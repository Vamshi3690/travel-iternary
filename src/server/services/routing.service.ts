import "server-only";

// Shared planning logic also powers the local guide when no spatial database is connected.
export { distanceKm, routeLegs, planEmptyDays, mealSlotCandidates } from "@/lib/routing-engine";
export type { Coordinates, CoordinateIndex, RouteLeg, DayPlanInput } from "@/lib/routing-engine";

import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { gridDisk, latLngToCell } from "h3-js";
import foodData from "@/data/hyderabad-food.json";
import placesData from "@/data/hyderabad.json";
import { coordsForStop, haversineKm, isClosedOnDay, weekdayForTripDay } from "@/lib/plan-visuals";
import { addDaysIso, inclusiveDayCount } from "@/lib/plan-stack-data";
import { foodMatchesPreferences, itineraryPlace, type FoodPersona, type Pacing, type TripStop } from "@/lib/travel-profile";
import * as schema from "@/server/db/schema";

export type NearbyPlaceResult = {
  id: string;
  name: string;
  distanceMeters: number;
  lat: number;
  lng: number;
};

/**
 * PostGIS spatial radius search for spots near a coordinate.
 * Requires the `postgis` extension (enabled on Neon PostgreSQL).
 */
export async function findNearbySpotsPostGIS(
  db: NodePgDatabase<typeof schema>,
  params: { lat: number; lng: number; radiusMeters?: number; limit?: number },
): Promise<NearbyPlaceResult[]> {
  const radiusMeters = params.radiusMeters ?? 5000;
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);

  const result = await db.execute(sql`
    SELECT
      id,
      name,
      lat,
      lng,
      ST_Distance(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography
      ) AS distance_meters
    FROM spots
    WHERE lat IS NOT NULL
      AND lng IS NOT NULL
      AND ST_DWithin(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography,
        ${radiusMeters}
      )
    ORDER BY distance_meters ASC
    LIMIT ${limit}
  `);

  const rows = (result as unknown as {
    rows: Array<{ id: string; name: string; lat: number; lng: number; distance_meters: number }>;
  }).rows;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    lat: Number(row.lat),
    lng: Number(row.lng),
    distanceMeters: Math.round(Number(row.distance_meters)),
  }));
}

/**
 * PostGIS spatial radius search for restaurants (meal-slot injection) near a coordinate.
 * Requires the `postgis` extension (enabled on Neon PostgreSQL).
 */
export async function findNearbyRestaurantsPostGIS(
  db: NodePgDatabase<typeof schema>,
  params: { lat: number; lng: number; radiusMeters?: number; limit?: number },
): Promise<NearbyPlaceResult[]> {
  const radiusMeters = params.radiusMeters ?? 3000;
  const limit = Math.min(Math.max(params.limit ?? 10, 1), 50);

  const result = await db.execute(sql`
    SELECT
      id,
      name,
      lat,
      lng,
      ST_Distance(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography
      ) AS distance_meters
    FROM restaurants
    WHERE lat IS NOT NULL
      AND lng IS NOT NULL
      AND ST_DWithin(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography,
        ${radiusMeters}
      )
    ORDER BY distance_meters ASC
    LIMIT ${limit}
  `);

  const rows = (result as unknown as {
    rows: Array<{ id: string; name: string; lat: number; lng: number; distance_meters: number }>;
  }).rows;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    lat: Number(row.lat),
    lng: Number(row.lng),
    distanceMeters: Math.round(Number(row.distance_meters)),
  }));
}

export type StayAnchoredItineraryInput = {
  cityId: string;
  startDate: string;
  endDate: string;
  stayCoords?: { lat: number; lng: number } | null;
  collectedEntityIds?: string[];
  mode: "collected" | "auto" | "template";
  userId?: string | null;
  foodPersona?: FoodPersona;
  dietaryPreferences?: string[];
  pacing?: Pacing;
  templateStops?: TripStop[];
};

export type ClosedDayConflict = {
  placeId: string;
  name: string;
  day: number;
  weekday: string;
  closedDay: string;
};

export type StayAnchoredItineraryResult = {
  cityId: string;
  startDate: string;
  endDate: string;
  dayCount: number;
  stops: TripStop[];
  mealCount: number;
  conflicts: ClosedDayConflict[];
  dayClusters: Array<{ day: number; h3Res7: string; weekday: string; date: string; stopCount: number }>;
  stayAnchored: boolean;
  summary: string;
};

function nearestNeighborOrder(
  ids: string[],
  anchor: { lat: number; lng: number },
): string[] {
  const remaining = [...ids];
  const ordered: string[] = [];
  let cursor = anchor;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const dist = haversineKm(cursor, coordsForStop(remaining[i], i));
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    ordered.push(picked);
    cursor = coordsForStop(picked, ordered.length);
  }

  return ordered;
}

/**
 * Build a stay-anchored, H3-clustered itinerary:
 * - Resolution 7 H3 cells group POIs into N contiguous daily neighborhood clusters.
 * - Nearest-neighbor sequencing starts and ends each day at `stayCoords`.
 * - Resolution 9 adjacent H3 cells (gridDisk k=3) inject profile-matched meal stops.
 * - Flags `closed_day` conflicts against exact calendar weekdays.
 */
export async function buildStayAnchoredItinerary(
  input: StayAnchoredItineraryInput,
  db?: NodePgDatabase<typeof schema>,
): Promise<StayAnchoredItineraryResult> {
  const dayCount = inclusiveDayCount(input.startDate, input.endDate);
  const anchor = input.stayCoords ?? { lat: 17.385, lng: 78.4867 };

  let foodPersona: FoodPersona = input.foodPersona ?? "Menu Seeker";
  let dietary: string[] = input.dietaryPreferences ?? [];
  const pacing: Pacing = input.pacing ?? "balanced";

  if (input.userId && db) {
    try {
      const [profileRow] = await db
        .select({
          preferencesJson: schema.users.preferencesJson,
        })
        .from(schema.users)
        .where(eq(schema.users.id, input.userId))
        .limit(1);
      const prefsObj = profileRow?.preferencesJson ?? {};
      const persona = prefsObj.default_food_persona ?? prefsObj.foodPersona;
      if (persona === "Menu Seeker" || persona === "Aesthetic Cafe" || persona === "Student Budget") {
        foodPersona = persona;
      }
      const savedDiet = prefsObj.dietary_preferences ?? prefsObj.dietary;
      if (Array.isArray(savedDiet) && !input.dietaryPreferences?.length) {
        dietary = savedDiet.filter((item): item is string => typeof item === "string");
      }
    } catch {
      // Gracefully continue with provided preferences when DB is unreachable.
    }
  }

  const usedMeals = new Set<string>();
  const finalStops: TripStop[] = [];
  let mealCount = 0;

  const buckets = new Map<string, string[]>();
  const addToBucket = (id: string) => {
    const coord = coordsForStop(id);
    const cellRes7 = latLngToCell(coord.lat, coord.lng, 7);
    const existing = buckets.get(cellRes7) ?? [];
    existing.push(id);
    buckets.set(cellRes7, existing);
  };

  if (input.mode === "template" && input.templateStops?.length) {
    for (let day = 1; day <= dayCount; day++) {
      const rawDayIds = input.templateStops
        .filter((s) => s.day === day)
        .map((s) => s.placeId)
        .filter((id) => Boolean(itineraryPlace(id)));
      const ordered = nearestNeighborOrder(rawDayIds, anchor);
      for (const placeId of ordered) {
        if (placeId.startsWith("HYD_F")) usedMeals.add(placeId);
        finalStops.push({ placeId, day });
      }
    }
    const overflow = input.templateStops
      .filter((s) => s.day > dayCount)
      .map((s) => s.placeId)
      .filter((id) => !finalStops.some((existing) => existing.placeId === id));
    overflow.slice(0, 3).forEach((placeId) => finalStops.push({ placeId, day: dayCount }));
  } else {
    const sourceIds =
      input.mode === "collected" && input.collectedEntityIds?.length
        ? input.collectedEntityIds.filter((id) => Boolean(itineraryPlace(id)))
        : placesData.places.slice(0, Math.min(placesData.places.length, dayCount * 3)).map((p) => p.id);

    const collectedPlaces = sourceIds.filter((id) => !id.startsWith("HYD_F"));
    const collectedFood = sourceIds.filter((id) => id.startsWith("HYD_F"));
    collectedPlaces.forEach(addToBucket);

    const orderedBuckets = Array.from(buckets.entries())
      .map(([cell, ids]) => {
        const firstCoord = coordsForStop(ids[0]);
        return { cell, ids, dist: haversineKm(anchor, firstCoord) };
      })
      .sort((a, b) => a.dist - b.dist);

    const dayLists: string[][] = Array.from({ length: dayCount }, () => []);
    if (orderedBuckets.length >= dayCount) {
      orderedBuckets.forEach((bucket, idx) => {
        const dayIdx = Math.min(dayCount - 1, Math.floor((idx * dayCount) / orderedBuckets.length));
        dayLists[dayIdx].push(...bucket.ids);
      });
    } else {
      const flat = orderedBuckets.flatMap((b) => b.ids);
      flat.forEach((id, idx) => {
        dayLists[idx % dayCount].push(id);
      });
    }

    for (const foodId of collectedFood) {
      const foodCoord = coordsForStop(foodId);
      let bestDay = 0;
      let bestDist = Infinity;
      for (let d = 0; d < dayCount; d++) {
        const ref = dayLists[d][0] ? coordsForStop(dayLists[d][0]) : anchor;
        const dist = haversineKm(ref, foodCoord);
        if (dist < bestDist) {
          bestDist = dist;
          bestDay = d;
        }
      }
      dayLists[bestDay].push(foodId);
      usedMeals.add(foodId);
    }

    const foodWithH3 = foodData.spots.map((spot) => {
      const coord = coordsForStop(spot.id);
      return {
        spot,
        coord,
        cellRes9: latLngToCell(coord.lat, coord.lng, 9),
      };
    });

    const prefs = { foodPersona, dietary, dailyBudget: 1500, pacing, transit: "cab_metro" as const };

    for (let d = 0; d < dayCount; d++) {
      const dayNumber = d + 1;
      const ordered = nearestNeighborOrder(dayLists[d], anchor);

      const hasMeal = ordered.some((id) => id.startsWith("HYD_F"));
      if (!hasMeal && ordered.length > 0) {
        const midStop = ordered[Math.min(1, ordered.length - 1)];
        const midCoord = coordsForStop(midStop);
        const midRes9 = latLngToCell(midCoord.lat, midCoord.lng, 9);
        const adjacentCells = new Set(gridDisk(midRes9, 3));

        const preferredPool = foodWithH3.filter(
          (item) => !usedMeals.has(item.spot.id) && foodMatchesPreferences(item.spot, prefs),
        );
        const fallbackPool = foodWithH3.filter((item) => !usedMeals.has(item.spot.id));
        const pool = preferredPool.length ? preferredPool : fallbackPool;

        const picked = [...pool].sort((a, b) => {
          const aAdj = Number(adjacentCells.has(a.cellRes9));
          const bAdj = Number(adjacentCells.has(b.cellRes9));
          if (bAdj !== aAdj) return bAdj - aAdj;
          return haversineKm(midCoord, a.coord) - haversineKm(midCoord, b.coord);
        })[0];

        if (picked) {
          usedMeals.add(picked.spot.id);
          mealCount++;
          ordered.splice(Math.min(1, ordered.length), 0, picked.spot.id);
        }
      }

      for (const placeId of ordered) {
        finalStops.push({ placeId, day: dayNumber });
      }
    }
  }

  const conflicts: ClosedDayConflict[] = [];
  for (const stop of finalStops) {
    const weekday = weekdayForTripDay(input.startDate, stop.day);
    if (isClosedOnDay(stop.placeId, weekday)) {
      const info = itineraryPlace(stop.placeId);
      conflicts.push({
        placeId: stop.placeId,
        name: info?.name ?? stop.placeId,
        day: stop.day,
        weekday,
        closedDay: info?.closedDay ?? weekday,
      });
    }
  }

  const dayClusters = Array.from({ length: dayCount }, (_, idx) => {
    const day = idx + 1;
    const dayStops = finalStops.filter((s) => s.day === day);
    const refCoord = dayStops[0] ? coordsForStop(dayStops[0].placeId) : anchor;
    return {
      day,
      h3Res7: latLngToCell(refCoord.lat, refCoord.lng, 7),
      weekday: weekdayForTripDay(input.startDate, day),
      date: addDaysIso(input.startDate, idx),
      stopCount: dayStops.length,
    };
  });

  const conflictNote = conflicts.length ? ` · ${conflicts.length} closure warning(s) flagged` : " · zero closure conflicts";
  const summary = `Built ${dayCount}-day H3 stay-anchored route (${finalStops.length} stops, ${mealCount} Res-9 meal detour(s))${conflictNote}.`;

  return {
    cityId: input.cityId,
    startDate: input.startDate,
    endDate: input.endDate,
    dayCount,
    stops: finalStops,
    mealCount,
    conflicts,
    dayClusters,
    stayAnchored: Boolean(input.stayCoords),
    summary,
  };
}

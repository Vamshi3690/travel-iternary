import placesData from "@/data/hyderabad.json";
import foodData from "@/data/hyderabad-food.json";
import { itineraryPlace, pacingRules, recommendedFood, type TravelProfile, type TripStop } from "@/lib/travel-profile";

export type StopKind = "place" | "food" | "stay";

export const CATEGORY_THEME: Record<StopKind, { color: string; bg: string; icon: string; label: string }> = {
  place: { color: "#FF5A5F", bg: "rgba(255, 90, 95, 0.11)", icon: "🏛️", label: "Place" },
  food: { color: "#F59E0B", bg: "rgba(245, 158, 11, 0.13)", icon: "🍜", label: "Food" },
  stay: { color: "#3B82F6", bg: "rgba(59, 130, 246, 0.12)", icon: "🛏️", label: "Stay" },
};

export const TIME_BLOCKS = [
  { key: "morning", icon: "🌅", label: "Morning" },
  { key: "afternoon", icon: "☀️", label: "Afternoon" },
  { key: "sunset", icon: "🌆", label: "Sunset" },
  { key: "night", icon: "🌙", label: "Night" },
] as const;

export type TimeBlock = (typeof TIME_BLOCKS)[number];

/** Assign a visual Time-of-Day block based on the stop's recommended best time and position in the day. */
export function timeBlockForStop(bestTimeOfDay: string | undefined, index: number, total: number): TimeBlock {
  const text = (bestTimeOfDay ?? "").toLowerCase();
  if (total === 1) return text.includes("sunset") || text.includes("evening") ? TIME_BLOCKS[2] : TIME_BLOCKS[0];
  if (index === 0) return TIME_BLOCKS[0];
  if (text.includes("night") || text.includes("dinner") || text.includes("late")) return TIME_BLOCKS[3];
  if (text.includes("sunset") || text.includes("evening") || (index === total - 1 && total >= 3)) return TIME_BLOCKS[2];
  return TIME_BLOCKS[1];
}

export function stopKindForId(id: string): StopKind {
  if (id.startsWith("HYD_F")) return "food";
  if (id.startsWith("stay-")) return "stay";
  return "place";
}

// Known landmark & cluster reference coordinates (Hyderabad) for map pins & dotted routes.
const CLUSTER_COORDS: Record<string, { lat: number; lng: number }> = {
  "Old City Cluster": { lat: 17.3616, lng: 78.4747 },
  "Western Golconda Corridor": { lat: 17.3833, lng: 78.4011 },
  "Central / Tank Bund Hub": { lat: 17.4156, lng: 78.475 },
  "Central / Secunderabad Cluster": { lat: 17.4399, lng: 78.4983 },
  "Banjara & Jubilee Hills Cluster": { lat: 17.4239, lng: 78.4275 },
  "HITEC City / Madhapur Cluster": { lat: 17.4435, lng: 78.3772 },
  "Western Outskirts Cluster": { lat: 17.3846, lng: 78.303 },
  "South-East Outskirts (Ramoji Corridor)": { lat: 17.2543, lng: 78.6808 },
  "Day Trip - West": { lat: 17.3119, lng: 77.8689 },
  "Day Trip - North-East": { lat: 17.5889, lng: 78.9438 },
};

const EXACT_PLACE_COORDS: Record<string, { lat: number; lng: number }> = {
  HYD001: { lat: 17.3616, lng: 78.4747 }, // Charminar
  HYD002: { lat: 17.3604, lng: 78.4736 }, // Mecca Masjid
  HYD003: { lat: 17.3578, lng: 78.4717 }, // Chowmahalla Palace
  HYD006: { lat: 17.3833, lng: 78.4011 }, // Golconda Fort
  HYD007: { lat: 17.395, lng: 78.3968 }, // Qutb Shahi Tombs
  HYD011: { lat: 17.3713, lng: 78.4804 }, // Salar Jung Museum
  HYD018: { lat: 17.4156, lng: 78.475 }, // Hussain Sagar Buddha Statue
  HYD029: { lat: 17.4062, lng: 78.4691 }, // Birla Mandir
  HYD038: { lat: 17.2543, lng: 78.6808 }, // Ramoji Film City
  HYD039: { lat: 17.3507, lng: 78.4513 }, // Nehru Zoological Park
};

/** Resolve deterministic map coordinates with slight visual jitter per stop inside a shared cluster. */
export function coordsForStop(id: string, index = 0): { lat: number; lng: number } {
  if (EXACT_PLACE_COORDS[id]) return EXACT_PLACE_COORDS[id];
  const info = itineraryPlace(id);
  const base = (info?.cluster && CLUSTER_COORDS[info.cluster]) || CLUSTER_COORDS["Central / Tank Bund Hub"];
  // Stable small offset so pins in the same cluster don't overlap on the map.
  const hash = Array.from(id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0) + index * 7;
  const dLat = ((hash % 9) - 4) * 0.0022;
  const dLng = (((hash * 3) % 9) - 4) * 0.0024;
  return { lat: base.lat + dLat, lng: base.lng + dLng };
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (n: number) => (n * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

/** Return bold travel-mode cue: walk (<= 1.4 km) or cab/auto. */
export function travelCue(fromId: string, toId: string): { icon: string; label: string; minutes: number; mode: "walk" | "cab" } {
  const a = coordsForStop(fromId);
  const b = coordsForStop(toId);
  const km = haversineKm(a, b);
  if (km <= 1.4) {
    const minutes = Math.max(3, Math.round((km / 4.5) * 60));
    return { icon: "🚶", label: `${minutes} min walk`, minutes, mode: "walk" };
  }
  const minutes = Math.max(8, Math.round((km / 22) * 60));
  return { icon: "🚕", label: `${minutes} min cab`, minutes, mode: "cab" };
}

export function dateForTripDay(startDate: string, day: number): Date {
  const date = new Date(`${startDate}T12:00:00`);
  date.setDate(date.getDate() + day - 1);
  return date;
}

export function weekdayForTripDay(startDate: string, day: number): string {
  return new Intl.DateTimeFormat("en", { weekday: "long" }).format(dateForTripDay(startDate, day));
}

export function isClosedOnDay(placeId: string, weekday: string): boolean {
  const info = itineraryPlace(placeId);
  if (!info?.closedDay || info.closedDay.toLowerCase() === "none") return false;
  return info.closedDay.toLowerCase().includes(weekday.toLowerCase());
}

/** Find an open day in the current trip (1..dayCount) for 1-tap conflict resolution. */
export function findOpenDayForStop(placeId: string, startDate: string, dayCount: number, currentDay: number): number | null {
  for (let d = 1; d <= dayCount; d++) {
    if (d === currentDay) continue;
    if (!isClosedOnDay(placeId, weekdayForTripDay(startDate, d))) return d;
  }
  return null;
}

/** Top nearby meal spots matching profile defaults for mid-timeline Meal Slot injection. */
export function nearbyMealsForCluster(cluster: string | undefined, profile: TravelProfile, usedIds: Set<string>, limit = 4) {
  const matches = recommendedFood(profile).filter((spot) => !usedIds.has(spot.id));
  const pool = matches.length ? matches : foodData.spots.filter((spot) => !usedIds.has(spot.id));
  return [...pool]
    .sort((a, b) => {
      const aSame = Number((itineraryPlace(a.id)?.cluster ?? "") === (cluster ?? ""));
      const bSame = Number((itineraryPlace(b.id)?.cluster ?? "") === (cluster ?? ""));
      return bSame - aSame || a.averageCostForOne - b.averageCostForOne;
    })
    .slice(0, limit);
}

/** 3 nearby alternatives in the same cluster/H3 zone for 1-tap Swap. */
export function swapAlternativesForStop(placeId: string, usedIds: Set<string>, limit = 3) {
  const kind = stopKindForId(placeId);
  const current = itineraryPlace(placeId);
  if (kind === "food") {
    return [...foodData.spots]
      .filter((spot) => spot.id !== placeId && !usedIds.has(spot.id))
      .sort((a, b) => {
        const aSame = Number((itineraryPlace(a.id)?.cluster ?? "") === (current?.cluster ?? ""));
        const bSame = Number((itineraryPlace(b.id)?.cluster ?? "") === (current?.cluster ?? ""));
        return bSame - aSame;
      })
      .slice(0, limit)
      .map((spot) => ({
        id: spot.id,
        name: spot.name,
        subtitle: `₹${spot.averageCostForOne} · ${spot.neighborhood}`,
        kind: "food" as const,
      }));
  }

  return [...placesData.places]
    .filter((place) => place.id !== placeId && !usedIds.has(place.id))
    .sort((a, b) => {
      const aSame = Number(a.cluster === (current?.cluster ?? ""));
      const bSame = Number(b.cluster === (current?.cluster ?? ""));
      return bSame - aSame;
    })
    .slice(0, limit)
    .map((place) => ({
      id: place.id,
      name: place.name,
      subtitle: `${place.recommendedDuration} · ${place.neighborhood}`,
      kind: "place" as const,
    }));
}

/** Magic 1-Tap Auto-Plan: clusters places by neighborhood, slots food, avoids closures. */
export function autoPlanTrip(params: {
  dayCount: number;
  startDate: string;
  profile: TravelProfile;
  existingStops: TripStop[];
  fullDayNames: ReadonlySet<string>;
}): { stops: TripStop[]; mealsAdded: number } {
  const cap = pacingRules[params.profile.pacing].cap;
  const used = new Set(params.existingStops.map((s) => s.placeId));
  const nextStops = [...params.existingStops];
  let mealsAdded = 0;

  for (let day = 1; day <= params.dayCount; day++) {
    if (nextStops.some((s) => s.day === day)) continue;
    const weekday = weekdayForTripDay(params.startDate, day);
    const openCandidates = placesData.places.filter(
      (p) => !used.has(p.id) && !params.fullDayNames.has(p.name) && !isClosedOnDay(p.id, weekday),
    );
    const anchor = openCandidates[0];
    if (!anchor) break;

    const clustered = [...openCandidates].sort(
      (a, b) => Number(b.cluster === anchor.cluster) - Number(a.cluster === anchor.cluster),
    );
    const pickedPlaces = clustered.slice(0, Math.max(1, cap - 1));
    const mealCandidates = nearbyMealsForCluster(anchor.cluster, params.profile, used, 1);
    const meal = mealCandidates[0];

    const dayOrder: string[] = [];
    for (let i = 0; i < pickedPlaces.length; i++) {
      dayOrder.push(pickedPlaces[i].id);
      if (i === 1 && meal) {
        dayOrder.push(meal.id);
        used.add(meal.id);
        mealsAdded++;
      }
      used.add(pickedPlaces[i].id);
    }
    if (meal && !dayOrder.includes(meal.id)) {
      dayOrder.push(meal.id);
      used.add(meal.id);
      mealsAdded++;
    }
    for (const placeId of dayOrder) {
      nextStops.push({ placeId, day });
    }
  }

  return { stops: nextStops, mealsAdded };
}

/** Quick visual catalog cards for Mode 2: Swipe & Tap Builder. */
export function swipeCatalogItems(usedIds: Set<string>, limit = 10) {
  const places = placesData.places
    .filter((p) => !usedIds.has(p.id))
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      name: p.name,
      kind: "place" as const,
      meta: `${p.neighborhood} · ${p.recommendedDuration || "1–2h"}`,
      cluster: p.cluster,
    }));
  const food = foodData.spots
    .filter((f) => !usedIds.has(f.id))
    .slice(0, 4)
    .map((f) => ({
      id: f.id,
      name: f.name,
      kind: "food" as const,
      meta: `${f.neighborhood} · ₹${f.averageCostForOne}`,
      cluster: itineraryPlace(f.id)?.cluster ?? "",
    }));
  return [...places, ...food].slice(0, limit);
}

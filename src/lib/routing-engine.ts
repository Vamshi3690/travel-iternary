import places from "@/data/hyderabad.json";
import { itineraryPlace, pacingRules, recommendedFood, transitAllowance, type PlanningPreferences, type TripStop, type Transit } from "@/lib/travel-profile";

export type Coordinates = { latitude: number; longitude: number };
export type CoordinateIndex = Record<string, Coordinates | undefined>;
export type RouteLeg = { from: string; to: string; distanceKm: number | null; travelMinutes: number; restMinutes: number };

/** Great-circle distance. Missing coordinates remain unknown. */
export function distanceKm(a?: Coordinates, b?: Coordinates): number | null {
  if (!a || !b) return null;
  const rad = (n: number) => n * Math.PI / 180;
  const dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

export function routeLegs(ids: string[], mode: Transit, restMinutes: number, coordinates: CoordinateIndex = {}): RouteLeg[] {
  return ids.slice(1).map((to, index) => {
    const from = ids[index];
    const km = distanceKm(coordinates[from], coordinates[to]);
    const speed: Record<Transit, number> = { walk_metro: 12, cab_metro: 20, self_drive: 22 };
    return { from, to, distanceKm: km, travelMinutes: km === null ? transitAllowance(from, to, mode) : Math.max(5, Math.ceil(km / speed[mode] * 60)), restMinutes };
  });
}

export type DayPlanInput = {
  days: number[]; existing: TripStop[]; profile: PlanningPreferences;
  fullDayNames: ReadonlySet<string>; coordinates?: CoordinateIndex; mealRadiusKm?: number;
};

/** Suggest stops for empty days, keeping existing plans intact. */
export function planEmptyDays({ days, existing, profile, fullDayNames, coordinates = {}, mealRadiusKm = 5 }: DayPlanInput) {
  const cap = pacingRules[profile.pacing].cap;
  const used = new Set(existing.map((stop) => stop.placeId));
  const additions: TripStop[] = [];
  const meals = recommendedFood(profile);
  let mealCount = 0;
  for (const day of new Set(days)) {
    if (existing.some((stop) => stop.day === day)) continue;
    const candidates = places.places.filter((place) => !used.has(place.id) && !fullDayNames.has(place.name));
    const first = candidates[0];
    if (!first) break;
    const ordered = [...candidates].sort((a, b) => Number(b.cluster === first.cluster) - Number(a.cluster === first.cluster));
    const eligibleMeals = meals.filter((spot) => {
      if (used.has(spot.id) || spot.averageCostForOne > profile.dailyBudget) return false;
      const distance = distanceKm(coordinates[first.id], coordinates[spot.id]);
      return distance === null || distance <= mealRadiusKm;
    });
    const meal = eligibleMeals.find((spot) => itineraryPlace(spot.id)?.cluster === first.cluster) ?? eligibleMeals[0];
    const ids = ordered.slice(0, cap - (meal ? 1 : 0)).map((place) => place.id);
    if (meal) { ids.push(meal.id); mealCount++; }
    for (const placeId of ids) { used.add(placeId); additions.push({ placeId, day }); }
  }
  return { additions, mealCount };
}

export function mealSlotCandidates(slot: string, profile: PlanningPreferences) {
  return recommendedFood(profile).filter((spot) => spot.mealSlots.some((value) => value.toLowerCase() === slot.toLowerCase()));
}


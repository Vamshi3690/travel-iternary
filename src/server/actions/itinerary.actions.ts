"use server";

import { planEmptyDays } from "@/server/services/routing.service";
import type { PlanningPreferences, TripStop } from "@/lib/travel-profile";

export async function generateItinerary(input: { days: number[]; existing: TripStop[]; profile: PlanningPreferences }) {
  const fullDayNames = new Set(["Ramoji Film City", "Wonderla Amusement Park", "Ananthagiri Hills & Kotpally Reservoir"]);
  return planEmptyDays({ ...input, fullDayNames });
}

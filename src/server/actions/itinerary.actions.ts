"use server";

import { auth } from "@clerk/nextjs/server";
import {
  buildStayAnchoredItinerary,
  planEmptyDays,
  type StayAnchoredItineraryInput,
  type StayAnchoredItineraryResult,
} from "@/server/services/routing.service";
import type { PlanningPreferences, TripStop } from "@/lib/travel-profile";

export async function generateItinerary(input: { days: number[]; existing: TripStop[]; profile: PlanningPreferences }) {
  const fullDayNames = new Set(["Ramoji Film City", "Wonderla Amusement Park", "Ananthagiri Hills & Kotpally Reservoir"]);
  return planEmptyDays({ ...input, fullDayNames });
}

export async function buildStayAnchoredItineraryAction(
  input: Omit<StayAnchoredItineraryInput, "userId">,
): Promise<StayAnchoredItineraryResult> {
  let userId: string | null = null;
  try {
    const session = await auth();
    userId = session.userId ?? null;
  } catch {
    userId = null;
  }
  return buildStayAnchoredItinerary({ ...input, userId });
}

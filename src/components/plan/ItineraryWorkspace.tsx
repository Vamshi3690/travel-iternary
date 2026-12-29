"use client";

import { PlanWorkspace } from "@/components/plan-workspace";
import type { TravelProfile, TripStay, TripStop } from "@/lib/travel-profile";

export type ItineraryWorkspaceProps = {
  stops: TripStop[];
  setStops: React.Dispatch<React.SetStateAction<TripStop[]>>;
  stays: TripStay[];
  setStays: React.Dispatch<React.SetStateAction<TripStay[]>>;
  stayCoords?: { lat: number; lng: number } | null;
  cityLabel?: string;
  startDate: string;
  setStartDate: (val: string) => void;
  dayCount: number;
  setDayCount: (val: number) => void;
  activeDay: number;
  setActiveDay: (val: number) => void;
  profile: TravelProfile;
  message: string;
  setMessage: (val: string) => void;
  saveTrip: () => void;
  addToTrip: (placeId: string, day: number) => void;
  moveStop: (placeId: string, targetDay: number, beforeId?: string) => void;
  removeStop: (placeId: string) => void;
  groupByArea: () => void;
};

/** Step 4 of the 4-Step Progressive Stack: unified 3-pane stay-anchored workspace. */
export function ItineraryWorkspace(props: ItineraryWorkspaceProps) {
  return <PlanWorkspace {...props} />;
}

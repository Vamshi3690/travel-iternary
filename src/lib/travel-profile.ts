import placesData from "@/data/hyderabad.json";
import foodData from "@/data/hyderabad-food.json";

export type FoodPersona = "Menu Seeker" | "Aesthetic Cafe" | "Student Budget";
export type Pacing = "relaxed" | "balanced" | "packed";
export type Transit = "walk_metro" | "cab_metro" | "self_drive";
export type StayTier = "hostel_budget" | "boutique" | "luxury";
export type TripStop = { placeId: string; day: number };
export type TripStay = { id: string; name: string; area: string };
export type TripSnapshot = { id: string; name: string; startDate: string; dayCount: number; stops: TripStop[]; stays?: TripStay[]; published: boolean; shared?: boolean; draft?: boolean };
export type TravelProfile = {
  fullName: string; username: string; avatar: string; homeCity: string;
  foodPersona: FoodPersona; dietary: string[]; dailyBudget: number;
  pacing: Pacing; transit: Transit; stayTier: StayTier;
  savedFood: string[]; vault: TripSnapshot[]; templatesCloned: number;
};
export type PlanningPreferences = Pick<TravelProfile, "foodPersona" | "dietary" | "dailyBudget" | "pacing" | "transit">;

export const profileKey = "wayfound-travel-profile-v1";
export const defaultProfile: TravelProfile = {
  fullName: "Traveler", username: "", avatar: "", homeCity: "",
  foodPersona: "Menu Seeker", dietary: [], dailyBudget: 1500,
  pacing: "balanced", transit: "cab_metro", stayTier: "boutique",
  savedFood: [], vault: [], templatesCloned: 0,
};
export const dietOptions = ["Pure Veg", "Halal", "Jain Friendly", "Vegan", "Eggless"];
export const pacingRules = {
  relaxed: { cap: 3, buffer: 45, label: "Relaxed · 2–3 stops" },
  balanced: { cap: 5, buffer: 30, label: "Balanced · 4–5 stops" },
  packed: { cap: 7, buffer: 15, label: "Packed · 6+ stops" },
};
export const transitOptions: Record<Transit, string> = { walk_metro: "Walk + Metro", cab_metro: "Cab / Auto", self_drive: "Rental Bike / Car" };
export const stayOptions: Record<StayTier, string> = { hostel_budget: "Hostel / Budget", boutique: "Boutique Hotel", luxury: "Luxury" };

export function foodMatchesPreferences(spot: (typeof foodData.spots)[number], profile: PlanningPreferences) {
  if (profile.foodPersona === "Student Budget" && spot.averageCostForOne > 200) return false;
  return profile.dietary.every((diet) => {
    const pattern = ({ "Pure Veg": /pure veg/i, Halal: /halal/i, "Jain Friendly": /jain/i, Vegan: /vegan/i, Eggless: /eggless/i } as Record<string, RegExp>)[diet];
    return !!pattern && spot.dietaryTags.some((tag) => pattern.test(tag));
  });
}

export function recommendedFood(profile: PlanningPreferences) {
  return foodData.spots.filter((spot) => foodMatchesPreferences(spot, profile)).sort((a, b) => {
    const score = (spot: typeof a) => profile.foodPersona === "Aesthetic Cafe"
      ? Number(spot.instagramWorthy || spot.vibeTags.some((tag) => /photogenic|rooftop/i.test(tag))) * 3 + Number(spot.personaFit.includes("Aesthetic Cafe"))
      : Number(spot.personaFit.includes(profile.foodPersona));
    return score(b) - score(a) || a.averageCostForOne - b.averageCostForOne;
  });
}

// The food workbook and places workbook use different names for overlapping areas.
const foodAreas: Record<string, string> = {
  Cluster_01_OldCity_Core: "Old City Cluster", Cluster_02_OldCity_Museums: "Old City Cluster",
  Cluster_03_Falaknuma_South: "Old City Cluster", Cluster_04_Golconda_Corridor: "Western Golconda Corridor",
  Cluster_05_HussainSagar_Loop: "Central / Tank Bund Hub", Cluster_06_Nampally_Abids: "Central / Tank Bund Hub",
  Cluster_07_Banjara_Jubilee: "Banjara & Jubilee Hills Cluster", Cluster_08_Madhapur_HITEC: "HITEC City / Madhapur Cluster",
  Cluster_09_Secunderabad_North: "Central / Secunderabad Cluster", Cluster_10_Central_Student_Hub: "Central / Tank Bund Hub",
  Cluster_11_OsmanSagar_West: "Western Outskirts Cluster", Cluster_12_Ramoji_East: "South-East Outskirts (Ramoji Corridor)",
  Cluster_14_Ananthagiri_DayTrip: "Day Trip - West", Cluster_15_Yadadri_Bhongir_DayTrip: "Day Trip - North-East",
};

export function itineraryPlace(id: string) {
  const place = placesData.places.find((item) => item.id === id);
  if (place) return place;
  const food = foodData.spots.find((item) => item.id === id);
  if (!food) return undefined;
  return { id: food.id, name: food.name, description: food.signatureDishes.join(", "), cluster: foodAreas[food.routingCluster] ?? food.routingCluster,
    recommendedDuration: "Meal stop", bestTimeOfDay: food.mealSlots.join(", "), closedDay: food.closedDay };
}

// Planning allowances only; the supplied guide has no coordinates or live travel times.
export function transitAllowance(from: string, to: string, mode: Transit) {
  const sameArea = itineraryPlace(from)?.cluster === itineraryPlace(to)?.cluster;
  const minutes: Record<Transit, [number, number]> = { walk_metro: [15, 45], cab_metro: [10, 30], self_drive: [10, 35] };
  return minutes[mode][sameArea ? 0 : 1];
}

export function templateLink(trip: TripSnapshot) {
  const payload = { name: trip.name, startDate: trip.startDate, dayCount: trip.dayCount, stops: trip.stops, stays: trip.stays ?? [] };
  return `${window.location.origin}/profile?template=${encodeURIComponent(btoa(encodeURIComponent(JSON.stringify(payload))))}#profile`;
}

export function readTemplate(value: string): TripSnapshot | null {
  try {
    const raw = JSON.parse(decodeURIComponent(atob(value)));
    if (typeof raw.name !== "string" || typeof raw.startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.startDate) || !Number.isInteger(raw.dayCount) || raw.dayCount < 1 || raw.dayCount > 7 || !Array.isArray(raw.stops)) return null;
    const stops: TripStop[] = raw.stops.filter((stop: TripStop) => stop && typeof stop.placeId === "string" && itineraryPlace(stop.placeId) && Number.isInteger(stop.day) && stop.day >= 1 && stop.day <= raw.dayCount);
    if (!stops.length) return null;
    const stays: TripStay[] = Array.isArray(raw.stays) ? raw.stays.filter((stay: TripStay) => stay && typeof stay.id === "string" && typeof stay.name === "string" && typeof stay.area === "string") : [];
    return { id: `shared-${Date.now()}`, name: raw.name.slice(0, 80), startDate: raw.startDate, dayCount: raw.dayCount, stops, stays, published: false, shared: true };
  } catch { return null; }
}

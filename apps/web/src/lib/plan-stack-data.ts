import placesData from "@/data/hyderabad.json";
import foodData from "@/data/hyderabad-food.json";
import { seedCities, seedCountries } from "@/server/db/seed-discovery";
import { STAYS_CATALOG, STAY_TIER_META } from "@/lib/stays-catalog";
import type { FoodPersona, Pacing, TripStop } from "@/lib/travel-profile";

export type PlanCityOption = {
  id: string;
  slug: string;
  name: string;
  countryName: string;
  countryFlag: string;
  region: string;
  tagline: string;
  recommendedDays: number;
  avgDailyBudgetUsd: number;
  centerLat: number;
  centerLng: number;
  gradient: string;
  isCurated: boolean;
  placesCount: number;
  foodCount: number;
};

export type PlanStayOption = {
  id: string;
  name: string;
  area: string;
  tier: "Budget" | "Boutique" | "Luxury";
  lat: number;
  lng: number;
  priceHint: string;
};

export type PlanPresetTemplate = {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  persona: FoodPersona;
  pacing: Pacing;
  days: number;
  author: string;
  clones?: number;
  stops: TripStop[];
};

const COUNTRY_BY_ID = new Map(seedCountries.map((c) => [c.id, c]));

export const PLAN_CITIES: PlanCityOption[] = seedCities.map((city) => {
  const country = COUNTRY_BY_ID.get(city.countryId);
  return {
    id: city.id,
    slug: city.slug,
    name: city.name,
    countryName: country?.name ?? "Global",
    countryFlag: country?.flagEmoji ?? "🌍",
    region: city.stateOrRegion ?? country?.region ?? "Featured",
    tagline: city.tagline ?? "",
    recommendedDays: city.recommendedDays ?? 3,
    avgDailyBudgetUsd: city.avgDailyBudgetUsd ?? 45,
    centerLat: city.centerLat ?? 17.385,
    centerLng: city.centerLng ?? 78.4867,
    gradient: city.heroGradient ?? "linear-gradient(145deg,#352249,#92517a 55%,#df9a68)",
    isCurated: Boolean(city.isCurated),
    placesCount: city.placesCount ?? 0,
    foodCount: city.foodSpotsCount ?? 0,
  };
});

export const HYDERABAD_STAYS: PlanStayOption[] = STAYS_CATALOG.map((stay) => ({
  id: stay.id,
  name: stay.name,
  area: stay.neighborhood,
  tier: STAY_TIER_META[stay.stayTier].shortLabel as PlanStayOption["tier"],
  lat: stay.latitude,
  lng: stay.longitude,
  priceHint: `₹${stay.nightlyRateInr.toLocaleString("en-IN")}/nt`,
}));

export const H3_SMART_PLANS: PlanPresetTemplate[] = [
  {
    id: "h3-student-budget",
    title: "Student Budget",
    subtitle: "Street-food gems under ₹200, free heritage walks & metro-linked clusters.",
    badge: "💸 Under ₹1,200/day",
    persona: "Student Budget",
    pacing: "packed",
    days: 3,
    author: "H3 Smart Planner",
    stops: [
      { placeId: "HYD001", day: 1 },
      { placeId: "HYD_F001", day: 1 },
      { placeId: "HYD002", day: 1 },
      { placeId: "HYD003", day: 1 },
      { placeId: "HYD006", day: 2 },
      { placeId: "HYD_F008", day: 2 },
      { placeId: "HYD007", day: 2 },
      { placeId: "HYD018", day: 3 },
      { placeId: "HYD_F003", day: 3 },
      { placeId: "HYD029", day: 3 },
    ],
  },
  {
    id: "h3-aesthetic-cafes",
    title: "Aesthetic Cafes",
    subtitle: "Courtyard specialty coffee, golden-hour rooftops & photogenic monuments.",
    badge: "📸 Photo-First",
    persona: "Aesthetic Cafe",
    pacing: "relaxed",
    days: 3,
    author: "H3 Smart Planner",
    stops: [
      { placeId: "HYD003", day: 1 },
      { placeId: "HYD_F001", day: 1 },
      { placeId: "HYD007", day: 2 },
      { placeId: "HYD_F007", day: 2 },
      { placeId: "HYD006", day: 2 },
      { placeId: "HYD018", day: 3 },
      { placeId: "HYD029", day: 3 },
    ],
  },
  {
    id: "h3-balanced-classic",
    title: "Balanced Classic",
    subtitle: "Charminar, Golconda, Salar Jung & iconic Deccan biryani with easy pacing.",
    badge: "⚖️ Most Popular",
    persona: "Menu Seeker",
    pacing: "balanced",
    days: 3,
    author: "H3 Smart Planner",
    stops: [
      { placeId: "HYD001", day: 1 },
      { placeId: "HYD_F002", day: 1 },
      { placeId: "HYD003", day: 1 },
      { placeId: "HYD011", day: 2 },
      { placeId: "HYD_F004", day: 2 },
      { placeId: "HYD018", day: 2 },
      { placeId: "HYD006", day: 3 },
      { placeId: "HYD_F007", day: 3 },
      { placeId: "HYD007", day: 3 },
    ],
  },
];

export const COMMUNITY_TEMPLATES: PlanPresetTemplate[] = [
  {
    id: "comm-old-city-loop",
    title: "Old City Forts & Irani Chai",
    subtitle: "Classic sunrise-to-sunset loop starting from Charminar with Nimrah & Shadab.",
    badge: "Verified Trip",
    persona: "Menu Seeker",
    pacing: "balanced",
    days: 2,
    author: "@arjun_wanders",
    clones: 142,
    stops: [
      { placeId: "HYD001", day: 1 },
      { placeId: "HYD_F001", day: 1 },
      { placeId: "HYD002", day: 1 },
      { placeId: "HYD_F002", day: 1 },
      { placeId: "HYD011", day: 2 },
      { placeId: "HYD_F004", day: 2 },
      { placeId: "HYD003", day: 2 },
    ],
  },
  {
    id: "comm-weekend-biryani",
    title: "48-Hour Biryani & Lake Sunset",
    subtitle: "Tight neighborhood clusters so you spend time eating, not stuck in traffic.",
    badge: "Verified Trip",
    persona: "Student Budget",
    pacing: "balanced",
    days: 2,
    author: "@kavya_eats",
    clones: 98,
    stops: [
      { placeId: "HYD006", day: 1 },
      { placeId: "HYD_F008", day: 1 },
      { placeId: "HYD007", day: 1 },
      { placeId: "HYD018", day: 2 },
      { placeId: "HYD_F003", day: 2 },
      { placeId: "HYD029", day: 2 },
    ],
  },
  {
    id: "comm-heritage-grand",
    title: "4-Day Royal Deccan Immersion",
    subtitle: "Palaces, stepwells, sunset forts, museums, and relaxed evening food walks.",
    badge: "Editorial Pick",
    persona: "Menu Seeker",
    pacing: "relaxed",
    days: 4,
    author: "@wayfound_editorial",
    clones: 215,
    stops: [
      { placeId: "HYD001", day: 1 },
      { placeId: "HYD_F001", day: 1 },
      { placeId: "HYD003", day: 1 },
      { placeId: "HYD011", day: 2 },
      { placeId: "HYD_F004", day: 2 },
      { placeId: "HYD006", day: 3 },
      { placeId: "HYD_F007", day: 3 },
      { placeId: "HYD018", day: 4 },
      { placeId: "HYD029", day: 4 },
    ],
  },
];

export type CollectibleItem = {
  id: string;
  name: string;
  kind: "place" | "food";
  area: string;
  meta: string;
  badge: string;
  closedDay?: string;
};

export function getCollectibleCatalog(citySlug: string): CollectibleItem[] {
  // Currently Hyderabad has full verified catalog; other cities gracefully show Hyderabad preview items labeled cleanly.
  void citySlug;
  const placeItems: CollectibleItem[] = placesData.places.slice(0, 18).map((p) => ({
    id: p.id,
    name: p.name,
    kind: "place",
    area: p.neighborhood || p.cluster,
    meta: p.recommendedDuration || "1–2h",
    badge: p.category.split("&")[0].trim(),
    closedDay: p.closedDay,
  }));
  const foodItems: CollectibleItem[] = foodData.spots.slice(0, 14).map((f) => ({
    id: f.id,
    name: f.name,
    kind: "food",
    area: f.neighborhood,
    meta: `₹${f.averageCostForOne} · ${f.mealSlots[0] ?? "Meal"}`,
    badge: f.spotType.split("/")[0].trim(),
    closedDay: f.closedDay,
  }));
  return [...placeItems, ...foodItems];
}

export function inclusiveDayCount(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 3;
  const diff = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  return Math.min(7, Math.max(1, diff));
}

export function formatShortDateWithDay(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(d);
}

export function addDaysIso(isoDate: string, offset: number): string {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const PLAN_INTAKE_KEY = "wayfound-plan-intake-v1";

export type PlanIntakeState = {
  cityId: string;
  startDate: string;
  endDate: string;
  stay: PlanStayOption | null;
  completedAt: number;
};

export function readPlanIntake(): PlanIntakeState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = JSON.parse(localStorage.getItem(PLAN_INTAKE_KEY) ?? "null") as Partial<PlanIntakeState> | null;
    if (!raw || typeof raw.cityId !== "string" || typeof raw.startDate !== "string" || typeof raw.endDate !== "string") {
      return null;
    }
    return {
      cityId: raw.cityId,
      startDate: raw.startDate,
      endDate: raw.endDate,
      stay: raw.stay ?? null,
      completedAt: typeof raw.completedAt === "number" ? raw.completedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writePlanIntake(intake: PlanIntakeState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PLAN_INTAKE_KEY, JSON.stringify(intake));
    // Also sync dates & stay anchor into the main trip workspace storage key.
    const existing = JSON.parse(localStorage.getItem("wayfound-hyderabad-trip") ?? "{}") as Record<string, unknown>;
    const dayCount = inclusiveDayCount(intake.startDate, intake.endDate);
    localStorage.setItem(
      "wayfound-hyderabad-trip",
      JSON.stringify({
        ...existing,
        startDate: intake.startDate,
        dayCount,
        stays: intake.stay
          ? [{ id: intake.stay.id, name: intake.stay.name, area: intake.stay.area }]
          : [],
      }),
    );
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

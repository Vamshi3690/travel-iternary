import { gridDisk, gridDistance, latLngToCell } from "h3-js";

export type StayTierKey = "hostel_budget" | "boutique_mid" | "heritage_luxury";
export type AffiliateProvider = "booking" | "agoda" | "hostelworld";

export type StayRecord = {
  id: string;
  cityId: string;
  name: string;
  stayTier: StayTierKey;
  propertyType: "Hostel" | "Boutique Hotel" | "Heritage Palace" | "Luxury Hotel";
  neighborhood: string;
  routingCluster: string;
  latitude: number;
  longitude: number;
  h3Res7: string;
  h3Res9: string;
  nightlyRateInr: number;
  nightlyRateUsd: number;
  rating: number;
  nearestMetroStation: string;
  metroWalkMinutes: number;
  vibeTags: string[];
  highlight: string;
  bookingAffiliateUrl: string;
  agodaAffiliateUrl: string;
  hostelworldAffiliateUrl: string | null;
  heroCreditUsername: string;
};

export const STAY_TIER_META: Record<
  StayTierKey,
  { label: string; shortLabel: string; persona: string; rangeLabel: string; color: string; bg: string; gradient: string }
> = {
  hostel_budget: {
    label: "Hostel & Budget",
    shortLabel: "Budget",
    persona: "Students & Solo Backpackers",
    rangeLabel: "₹500–₹1,500/nt",
    color: "#0f766e",
    bg: "rgba(15, 118, 110, 0.12)",
    gradient: "linear-gradient(145deg,#134e4a 0%,#0f766e 58%,#5eead4 100%)",
  },
  boutique_mid: {
    label: "Boutique Mid-Range",
    shortLabel: "Boutique",
    persona: "Couples & Aesthetic Explorers",
    rangeLabel: "₹2,400–₹6,500/nt",
    color: "#4F46E5",
    bg: "rgba(79, 70, 229, 0.12)",
    gradient: "linear-gradient(145deg,#312e81 0%,#4f46e5 58%,#a5b4fc 100%)",
  },
  heritage_luxury: {
    label: "Heritage & Luxury",
    shortLabel: "Luxury",
    persona: "Luxury & Experiential Travelers",
    rangeLabel: "₹9,500+/nt",
    color: "#1d4ed8",
    bg: "rgba(29, 78, 216, 0.12)",
    gradient: "linear-gradient(145deg,#1e3a5f 0%,#2563eb 58%,#93c5fd 100%)",
  },
};

type RawStay = Omit<StayRecord, "h3Res7" | "h3Res9">;

const RAW_HYDERABAD_STAYS: RawStay[] = [
  // hostel_budget — Students & Solo Backpackers
  {
    id: "STY-HYD-001",
    cityId: "city-hyderabad",
    name: "Zostel Hyderabad",
    stayTier: "hostel_budget",
    propertyType: "Hostel",
    neighborhood: "Gachibowli / Madhapur",
    routingCluster: "HITEC City / Madhapur Cluster",
    latitude: 17.4419,
    longitude: 78.3812,
    nightlyRateInr: 950,
    nightlyRateUsd: 11,
    rating: 4.6,
    nearestMetroStation: "Durgam Cheruvu",
    metroWalkMinutes: 11,
    vibeTags: ["Student Friendly", "Free Wi-Fi", "Social Lounge", "Dorm & Private"],
    highlight: "Co-working lounge, fast Wi-Fi & easy access to western tech/lake hubs.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=Zostel+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=Zostel+Hyderabad",
    hostelworldAffiliateUrl: "https://www.hostelworld.com/findabed.php/ChosenCity.Hyderabad/Country.India",
    heroCreditUsername: "solo_rohan",
  },
  {
    id: "STY-HYD-002",
    cityId: "city-hyderabad",
    name: "Olive Backpackers",
    stayTier: "hostel_budget",
    propertyType: "Hostel",
    neighborhood: "Banjara Hills",
    routingCluster: "Banjara & Jubilee Hills Cluster",
    latitude: 17.4192,
    longitude: 78.4425,
    nightlyRateInr: 820,
    nightlyRateUsd: 10,
    rating: 4.4,
    nearestMetroStation: "Panjagutta",
    metroWalkMinutes: 9,
    vibeTags: ["Student Friendly", "Near Metro", "Free Wi-Fi", "Cafe Street"],
    highlight: "Walkable to Jubilee cafés, central metro line & budget eateries.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=Olive+Backpackers+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=Olive+Backpackers+Hyderabad",
    hostelworldAffiliateUrl: "https://www.hostelworld.com/findabed.php/ChosenCity.Hyderabad/Country.India",
    heroCreditUsername: "hyderabaddorms",
  },
  {
    id: "STY-HYD-003",
    cityId: "city-hyderabad",
    name: "goSTOPS Hyderabad",
    stayTier: "hostel_budget",
    propertyType: "Hostel",
    neighborhood: "Abids / Nampally",
    routingCluster: "Central / Tank Bund Hub",
    latitude: 17.3905,
    longitude: 78.4765,
    nightlyRateInr: 680,
    nightlyRateUsd: 8,
    rating: 4.3,
    nearestMetroStation: "Nampally",
    metroWalkMinutes: 5,
    vibeTags: ["Budget Gem", "Near Metro", "Old City Gateway", "Free Wi-Fi"],
    highlight: "5-min walk to Nampally Metro and direct auto hops to Charminar.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=goSTOPS+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=goSTOPS+Hyderabad",
    hostelworldAffiliateUrl: "https://www.hostelworld.com/findabed.php/ChosenCity.Hyderabad/Country.India",
    heroCreditUsername: "backpack_deccan",
  },

  // boutique_mid — Couples & Aesthetic Explorers
  {
    id: "STY-HYD-004",
    cityId: "city-hyderabad",
    name: "Taj Mahal Hotel Abids",
    stayTier: "boutique_mid",
    propertyType: "Boutique Hotel",
    neighborhood: "Abids",
    routingCluster: "Central / Tank Bund Hub",
    latitude: 17.3932,
    longitude: 78.4748,
    nightlyRateInr: 3400,
    nightlyRateUsd: 41,
    rating: 4.5,
    nearestMetroStation: "Gandhi Bhavan",
    metroWalkMinutes: 7,
    vibeTags: ["Heritage Charm", "Breakfast Included", "Walk Score 9/10", "Pure Veg Dining"],
    highlight: "Iconic 1940s heritage facade with legendary South Indian breakfast included.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=Taj+Mahal+Hotel+Abids+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=Taj+Mahal+Hotel+Abids",
    hostelworldAffiliateUrl: null,
    heroCreditUsername: "arch_frames",
  },
  {
    id: "STY-HYD-005",
    cityId: "city-hyderabad",
    name: "The Golkonda Hotel",
    stayTier: "boutique_mid",
    propertyType: "Boutique Hotel",
    neighborhood: "Masab Tank / Banjara Hills",
    routingCluster: "Banjara & Jubilee Hills Cluster",
    latitude: 17.4055,
    longitude: 78.454,
    nightlyRateInr: 5800,
    nightlyRateUsd: 69,
    rating: 4.5,
    nearestMetroStation: "Lakdikapul",
    metroWalkMinutes: 10,
    vibeTags: ["Aesthetic 8.6", "Breakfast Included", "Pool", "Deccan Dining"],
    highlight: "Balanced base halfway between Old City forts and Jubilee Hills cafés.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=The+Golkonda+Hotel+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=The+Golkonda+Hotel+Hyderabad",
    hostelworldAffiliateUrl: null,
    heroCreditUsername: "deccan_stays",
  },
  {
    id: "STY-HYD-006",
    cityId: "city-hyderabad",
    name: "Lemon Tree Premier HITEC",
    stayTier: "boutique_mid",
    propertyType: "Boutique Hotel",
    neighborhood: "HITEC City / Madhapur",
    routingCluster: "HITEC City / Madhapur Cluster",
    latitude: 17.4488,
    longitude: 78.3804,
    nightlyRateInr: 5200,
    nightlyRateUsd: 62,
    rating: 4.4,
    nearestMetroStation: "Raidurg",
    metroWalkMinutes: 8,
    vibeTags: ["Near Metro", "Rooftop Pool", "Breakfast Included", "Business & Leisure"],
    highlight: "Bright contemporary rooms near Durgam Cheruvu & Shilparamam.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=Lemon+Tree+Premier+HITEC+City+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=Lemon+Tree+Premier+HITEC+City",
    hostelworldAffiliateUrl: null,
    heroCreditUsername: "madhapur_lens",
  },
  {
    id: "STY-HYD-007",
    cityId: "city-hyderabad",
    name: "Minerva Grand Secunderabad",
    stayTier: "boutique_mid",
    propertyType: "Boutique Hotel",
    neighborhood: "Secunderabad",
    routingCluster: "Central / Secunderabad Cluster",
    latitude: 17.4399,
    longitude: 78.4983,
    nightlyRateInr: 3600,
    nightlyRateUsd: 43,
    rating: 4.3,
    nearestMetroStation: "Paradise",
    metroWalkMinutes: 4,
    vibeTags: ["Near Metro", "Breakfast Included", "Family Friendly", "Central"],
    highlight: "4-min walk to Paradise Metro & classic Secunderabad biryani spots.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=Minerva+Grand+Secunderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=Minerva+Grand+Secunderabad",
    hostelworldAffiliateUrl: null,
    heroCreditUsername: "secbad_walks",
  },

  // heritage_luxury — Luxury & Experiential Travelers
  {
    id: "STY-HYD-008",
    cityId: "city-hyderabad",
    name: "Taj Falaknuma Palace",
    stayTier: "heritage_luxury",
    propertyType: "Heritage Palace",
    neighborhood: "Falaknuma / Old City",
    routingCluster: "Old City Cluster",
    latitude: 17.3314,
    longitude: 78.4675,
    nightlyRateInr: 38000,
    nightlyRateUsd: 455,
    rating: 4.9,
    nearestMetroStation: "Falaknuma (Old City)",
    metroWalkMinutes: 14,
    vibeTags: ["Royal Palace", "Airport Transfer", "Spa & Pool", "Heritage Tour"],
    highlight: "Nizam's former hilltop palace with horse-carriage arrival & Adaa dining.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=Taj+Falaknuma+Palace+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=Taj+Falaknuma+Palace",
    hostelworldAffiliateUrl: null,
    heroCreditUsername: "palace_stories",
  },
  {
    id: "STY-HYD-009",
    cityId: "city-hyderabad",
    name: "ITC Kohenur",
    stayTier: "heritage_luxury",
    propertyType: "Luxury Hotel",
    neighborhood: "HITEC City / Durgam Cheruvu",
    routingCluster: "HITEC City / Madhapur Cluster",
    latitude: 17.4342,
    longitude: 78.3879,
    nightlyRateInr: 14500,
    nightlyRateUsd: 174,
    rating: 4.8,
    nearestMetroStation: "Durgam Cheruvu",
    metroWalkMinutes: 9,
    vibeTags: ["Lake Views", "Spa & Pool", "Airport Transfer", "Fine Dining"],
    highlight: "Overlooking Durgam Cheruvu with iconic Golconda & Dum Pukht kitchens.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=ITC+Kohenur+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=ITC+Kohenur+Hyderabad",
    hostelworldAffiliateUrl: null,
    heroCreditUsername: "lakeview_hyd",
  },
  {
    id: "STY-HYD-010",
    cityId: "city-hyderabad",
    name: "Trident Hyderabad",
    stayTier: "heritage_luxury",
    propertyType: "Luxury Hotel",
    neighborhood: "HITEC City / Madhapur",
    routingCluster: "HITEC City / Madhapur Cluster",
    latitude: 17.4494,
    longitude: 78.3819,
    nightlyRateInr: 11200,
    nightlyRateUsd: 134,
    rating: 4.7,
    nearestMetroStation: "HITEC City",
    metroWalkMinutes: 7,
    vibeTags: ["Infinity Pool", "Spa & Wellness", "Airport Transfer", "Courtyard"],
    highlight: "Calm marble sanctuary with infinity pool minutes from Shilparamam.",
    bookingAffiliateUrl: "https://www.booking.com/searchresults.html?ss=Trident+Hyderabad",
    agodaAffiliateUrl: "https://www.agoda.com/search?city=10523&textToSearch=Trident+Hyderabad",
    hostelworldAffiliateUrl: null,
    heroCreditUsername: "lux_india",
  },
];

export const STAYS_CATALOG: StayRecord[] = RAW_HYDERABAD_STAYS.map((stay) => ({
  ...stay,
  h3Res7: latLngToCell(stay.latitude, stay.longitude, 7),
  h3Res9: latLngToCell(stay.latitude, stay.longitude, 9),
}));

export function getStayById(stayId: string): StayRecord | undefined {
  return STAYS_CATALOG.find((s) => s.id === stayId);
}

/** Build tracked server redirect URL injecting Step 2 calendar dates. */
export function stayRedirectUrl(params: {
  stayId: string;
  provider: AffiliateProvider;
  checkIn?: string;
  checkOut?: string;
}): string {
  const qs = new URLSearchParams({ provider: params.provider });
  if (params.checkIn) qs.set("checkin", params.checkIn);
  if (params.checkOut) qs.set("checkout", params.checkOut);
  return `/api/redirect/stay/${encodeURIComponent(params.stayId)}?${qs.toString()}`;
}

export type RecommendedStay = StayRecord & {
  distanceKm: number;
  walkToFirstMin: number;
  sameH3Zone: boolean;
  h3RingDistance: number;
};

function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (n: number) => (n * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

/**
 * Reverse Recommender ("Where Should I Stay?"):
 * Calculates the centroid H3 Resolution 7 hexagon of the traveler's chosen stops
 * and returns the top N stays inside or closest to that exact zone.
 */
export function recommendStaysForCentroid(
  stopCoords: Array<{ lat: number; lng: number }>,
  options?: { preferredTier?: StayTierKey; limit?: number },
): { centroidCellRes7: string; stays: RecommendedStay[] } {
  const limit = options?.limit ?? 3;
  const centroid = stopCoords.length
    ? {
        lat: stopCoords.reduce((sum, c) => sum + c.lat, 0) / stopCoords.length,
        lng: stopCoords.reduce((sum, c) => sum + c.lng, 0) / stopCoords.length,
      }
    : { lat: 17.395, lng: 78.46 };

  const firstStop = stopCoords[0] ?? centroid;
  const centroidCellRes7 = latLngToCell(centroid.lat, centroid.lng, 7);
  const nearbyCells = new Set(gridDisk(centroidCellRes7, 2));

  const ranked = STAYS_CATALOG.map((stay): RecommendedStay => {
    const distanceKm = kmBetween(centroid, { lat: stay.latitude, lng: stay.longitude });
    const firstDistKm = kmBetween(firstStop, { lat: stay.latitude, lng: stay.longitude });
    const walkToFirstMin = Math.max(4, Math.round((firstDistKm / 4.5) * 60));
    let ring = 99;
    try {
      ring = gridDistance(centroidCellRes7, stay.h3Res7);
    } catch {
      ring = 99;
    }
    return {
      ...stay,
      distanceKm: Math.round(distanceKm * 10) / 10,
      walkToFirstMin,
      sameH3Zone: nearbyCells.has(stay.h3Res7),
      h3RingDistance: ring,
    };
  }).sort((a, b) => {
    if (options?.preferredTier) {
      const aMatch = Number(a.stayTier === options.preferredTier);
      const bMatch = Number(b.stayTier === options.preferredTier);
      if (bMatch !== aMatch) return bMatch - aMatch;
    }
    if (b.sameH3Zone !== a.sameH3Zone) return Number(b.sameH3Zone) - Number(a.sameH3Zone);
    return a.distanceKm - b.distanceKm;
  });

  return { centroidCellRes7, stays: ranked.slice(0, limit) };
}

export type LatLng = {
  lat: number;
  lng: number;
};

export type StopKind = "place" | "food" | "stay";

export type StayTierKey = "hostel_budget" | "boutique_mid" | "heritage_luxury";

export type AffiliateProvider = "booking" | "agoda" | "hostelworld";

export type SharedTripStop = {
  placeId: string;
  day: number;
};

export type SharedTripStay = {
  id: string;
  name: string;
  area: string;
};

export type SharedItinerary = {
  id: string;
  title: string;
  city: string;
  startDate: string;
  dayCount: number;
  stops: SharedTripStop[];
  stays: SharedTripStay[];
  source: "saved" | "curated";
  author?: string;
};

export type SharedStayDTO = {
  id: string;
  cityId: string;
  name: string;
  stayTier: StayTierKey;
  propertyType: string;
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
};

export type H3HexPolygon = {
  cell: string;
  boundary: LatLng[];
};

export type NearbyResponseDTO = {
  center: LatLng;
  centerCell: string;
  resolution: number;
  k: number;
  cells: string[];
  polygons: H3HexPolygon[];
  places: Array<{
    id: string;
    name: string;
    kind: "place";
    category: string;
    neighborhood: string;
    lat: number;
    lng: number;
    distanceKm: number;
  }>;
  food: Array<{
    id: string;
    name: string;
    kind: "food";
    averageCostForOne: number;
    neighborhood: string;
    mealSlots: string[];
    lat: number;
    lng: number;
    distanceKm: number;
  }>;
  stays: Array<{
    id: string;
    name: string;
    kind: "stay";
    stayTier: StayTierKey;
    nightlyRateInr: number;
    neighborhood: string;
    lat: number;
    lng: number;
    h3Res7: string;
    distanceKm: number;
  }>;
};

export const DESIGN_TOKENS = {
  canvas: "#FAF9F6",
  surface: "#FFFFFF",
  border: "#E5E5E0",
  ink: "#141413",
  muted: "#575652",
  placeAccent: "#FF5A5F",
  foodAccent: "#F59E0B",
  stayAccent: "#3B82F6",
} as const;

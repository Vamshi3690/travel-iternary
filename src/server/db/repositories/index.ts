import type { Place, Spot, Cost, Verification } from "@/server/db/repositories/types";

export interface PlaceFilter {
  type?: string;
  parentId?: string;
  limit?: number;
  offset?: number;
}

export interface PlaceWithSpots {
  place: Place;
  spots: Spot[];
}

export interface SpotWithDetails extends Spot {
  place: Place;
  costs: Cost[];
  verifications: Verification[];
}

export interface NearbySpot extends Spot {
  distanceKm: number;
  place?: Place;
}

export interface PlaceRepository {
  listPlaces(filter?: PlaceFilter): Promise<{ places: Place[]; total: number }>;
  getPlace(slug: string): Promise<Place | null>;
  getPlaceWithSpots(slug: string): Promise<PlaceWithSpots | null>;
  getPlaceWithSpotsDetails(slug: string): Promise<{ place: Place; spots: SpotWithDetails[] } | null>;
  getSpot(slug: string): Promise<SpotWithDetails | null>;
  searchPlaces(query: string, limit?: number): Promise<Spot[]>;
  getHierarchy(slug: string): Promise<{ country?: Place; state?: Place; city?: Place; village?: Place } | null>;
  getNearby(lat: number, lng: number, options?: { radiusKm?: number; limit?: number }): Promise<NearbySpot[]>;
}

/** Haversine great-circle distance in kilometres. Pure and testable; used by the repository
 * after a bounding-box prefilter in SQL. Replace with PostGIS ST_Distance when available. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371.0088; // Earth mean radius, km
  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δφ = toRad(lat2 - lat1);
  const Δλ = toRad(lng2 - lng1);
  const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

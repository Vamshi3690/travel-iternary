// Shared planning logic also powers the local guide when no spatial database is connected.
export { distanceKm, routeLegs, planEmptyDays, mealSlotCandidates } from "@/lib/routing-engine";
export type { Coordinates, CoordinateIndex, RouteLeg, DayPlanInput } from "@/lib/routing-engine";

import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/server/db/schema";

export type NearbyPlaceResult = {
  id: string;
  name: string;
  distanceMeters: number;
  lat: number;
  lng: number;
};

/**
 * PostGIS spatial radius search for spots near a coordinate.
 * Requires the `postgis` extension (enabled on Neon PostgreSQL).
 */
export async function findNearbySpotsPostGIS(
  db: NodePgDatabase<typeof schema>,
  params: { lat: number; lng: number; radiusMeters?: number; limit?: number },
): Promise<NearbyPlaceResult[]> {
  const radiusMeters = params.radiusMeters ?? 5000;
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);

  const result = await db.execute(sql`
    SELECT
      id,
      name,
      lat,
      lng,
      ST_Distance(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography
      ) AS distance_meters
    FROM spots
    WHERE lat IS NOT NULL
      AND lng IS NOT NULL
      AND ST_DWithin(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography,
        ${radiusMeters}
      )
    ORDER BY distance_meters ASC
    LIMIT ${limit}
  `);

  const rows = (result as unknown as {
    rows: Array<{ id: string; name: string; lat: number; lng: number; distance_meters: number }>;
  }).rows;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    lat: Number(row.lat),
    lng: Number(row.lng),
    distanceMeters: Math.round(Number(row.distance_meters)),
  }));
}

/**
 * PostGIS spatial radius search for restaurants (meal-slot injection) near a coordinate.
 * Requires the `postgis` extension (enabled on Neon PostgreSQL).
 */
export async function findNearbyRestaurantsPostGIS(
  db: NodePgDatabase<typeof schema>,
  params: { lat: number; lng: number; radiusMeters?: number; limit?: number },
): Promise<NearbyPlaceResult[]> {
  const radiusMeters = params.radiusMeters ?? 3000;
  const limit = Math.min(Math.max(params.limit ?? 10, 1), 50);

  const result = await db.execute(sql`
    SELECT
      id,
      name,
      lat,
      lng,
      ST_Distance(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography
      ) AS distance_meters
    FROM restaurants
    WHERE lat IS NOT NULL
      AND lng IS NOT NULL
      AND ST_DWithin(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography,
        ${radiusMeters}
      )
    ORDER BY distance_meters ASC
    LIMIT ${limit}
  `);

  const rows = (result as unknown as {
    rows: Array<{ id: string; name: string; lat: number; lng: number; distance_meters: number }>;
  }).rows;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    lat: Number(row.lat),
    lng: Number(row.lng),
    distanceMeters: Math.round(Number(row.distance_meters)),
  }));
}

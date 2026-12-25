import { inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { gridDisk, latLngToCell } from "h3-js";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import * as schema from "@/server/db/schema";

export const H3_RESOLUTION = 9;
export const DEFAULT_GRID_RADIUS = 2;

export const createH3SpotSchema = z.object({
  placeId: z.string().min(1).default("hyderabad"),
  cityId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().min(1).max(80).default("Landmark"),
  hook: z.string().max(280).nullable().optional(),
  description: z.string().trim().min(1).max(2000).default("Traveler-indexed location."),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

export type CreateH3SpotInput = z.infer<typeof createH3SpotSchema>;

/** Convert (lat, lng) into a resolution-9 Uber H3 cell index string (max 15 chars). */
export function computeH3Index(lat: number, lng: number, resolution = H3_RESOLUTION): string {
  return latLngToCell(lat, lng, resolution);
}

/** Return the center H3 cell and all cells within k-ring distance (default k=2 => 19 hexagons). */
export function computeH3Disk(lat: number, lng: number, k = DEFAULT_GRID_RADIUS) {
  const safeK = Math.min(Math.max(Math.trunc(k), 0), 4);
  const centerCell = computeH3Index(lat, lng, H3_RESOLUTION);
  const cells = gridDisk(centerCell, safeK);
  return { centerCell, cells, k: safeK, resolution: H3_RESOLUTION };
}

function slugifyName(name: string): string {
  const base = name
    .toLocaleLowerCase("en")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 60);
  return `${base || "spot"}-${randomUUID().slice(0, 6)}`;
}

/** Compute resolution-9 h3_index and insert a spot record into Neon PostgreSQL. */
export async function insertSpotWithH3(
  db: NodePgDatabase<typeof schema>,
  input: CreateH3SpotInput,
) {
  const h3Index = computeH3Index(input.lat, input.lng, H3_RESOLUTION);
  const id = `spot_${randomUUID()}`;
  const slug = input.slug ?? slugifyName(input.name);

  const [created] = await db
    .insert(schema.spots)
    .values({
      id,
      placeId: input.placeId,
      cityId: input.cityId ?? null,
      slug,
      name: input.name,
      category: input.category,
      hook: input.hook ?? null,
      description: input.description,
      lat: input.lat,
      lng: input.lng,
      h3Index,
      status: "active",
    })
    .returning();

  return { spot: created, h3Index };
}

/** Query nearby spots from Neon using gridDisk(centerCell, 2) and WHERE h3_index IN (...). */
export async function findSpotsInH3Disk(
  db: NodePgDatabase<typeof schema>,
  params: { lat: number; lng: number; k?: number },
) {
  const { centerCell, cells, k, resolution } = computeH3Disk(
    params.lat,
    params.lng,
    params.k ?? DEFAULT_GRID_RADIUS,
  );

  const spots = await db
    .select({
      id: schema.spots.id,
      slug: schema.spots.slug,
      name: schema.spots.name,
      category: schema.spots.category,
      hook: schema.spots.hook,
      lat: schema.spots.lat,
      lng: schema.spots.lng,
      h3Index: schema.spots.h3Index,
    })
    .from(schema.spots)
    .where(inArray(schema.spots.h3Index, cells));

  return {
    center: { lat: params.lat, lng: params.lng, cell: centerCell },
    resolution,
    k,
    cells,
    count: spots.length,
    spots,
  };
}

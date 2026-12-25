"use server";

import { getDb } from "@/server/db";
import {
  createH3SpotSchema,
  DEFAULT_GRID_RADIUS,
  findSpotsInH3Disk,
  insertSpotWithH3,
  type CreateH3SpotInput,
} from "@/server/services/h3.service";

export async function createSpotWithH3(input: CreateH3SpotInput) {
  const parsed = createH3SpotSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const db = await getDb();
  const result = await insertSpotWithH3(db, parsed.data);
  return { ok: true as const, ...result };
}

export async function queryNearbyH3Spots(params: { lat: number; lng: number; k?: number }) {
  const db = await getDb();
  return findSpotsInH3Disk(db, {
    lat: params.lat,
    lng: params.lng,
    k: params.k ?? DEFAULT_GRID_RADIUS,
  });
}

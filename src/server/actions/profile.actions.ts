"use server";

import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getOrSyncCurrentUser, toPublicUser, type PublicUser } from "@/server/auth/user-sync";
import { getDb, schema } from "@/server/db";

const updateProfileSchema = z.object({
  firstName: z.string().max(80).nullable().optional(),
  lastName: z.string().max(80).nullable().optional(),
  username: z.string().max(50).nullable().optional(),
  homeCity: z.string().max(100).nullable().optional(),
  preferences: z
    .object({
      foodPersona: z.enum(["Menu Seeker", "Aesthetic Cafe", "Student Budget"]).optional(),
      dietary: z.array(z.string().max(40)).max(10).optional(),
      dailyBudget: z.number().int().min(0).max(1_000_000).optional(),
      pacing: z.enum(["relaxed", "balanced", "packed"]).optional(),
      transit: z.enum(["walk_metro", "cab_metro", "self_drive"]).optional(),
      stayTier: z.enum(["hostel_budget", "boutique", "luxury"]).optional(),
    })
    .optional(),
});

export async function getMyProfile(): Promise<PublicUser | null> {
  return getOrSyncCurrentUser();
}

export async function updateMyProfile(input: z.infer<typeof updateProfileSchema>) {
  const user = await getOrSyncCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Unauthorized" };
  }

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: "Invalid profile data", issues: parsed.error.issues };
  }

  const db = await getDb();
  const nextPreferences = parsed.data.preferences
    ? { ...(user.preferencesJson ?? {}), ...parsed.data.preferences }
    : user.preferencesJson;

  const [updated] = await db
    .update(schema.users)
    .set({
      firstName: parsed.data.firstName !== undefined ? parsed.data.firstName : user.firstName,
      lastName: parsed.data.lastName !== undefined ? parsed.data.lastName : user.lastName,
      username: parsed.data.username !== undefined ? parsed.data.username : user.username,
      homeCity: parsed.data.homeCity !== undefined ? parsed.data.homeCity : user.homeCity,
      preferencesJson: nextPreferences,
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, user.id))
    .returning();

  return { ok: true as const, user: toPublicUser(updated) };
}

export async function listSavedSpots() {
  const user = await getOrSyncCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Unauthorized", spotIds: [] as string[] };
  }

  const db = await getDb();
  const rows = await db
    .select({ spotId: schema.saved.spotId })
    .from(schema.saved)
    .where(eq(schema.saved.userId, user.id));

  return { ok: true as const, spotIds: rows.map((row) => row.spotId) };
}

export async function saveSpot(spotId: string) {
  const user = await getOrSyncCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Unauthorized" };
  }

  const db = await getDb();
  const [spot] = await db
    .select({ id: schema.spots.id })
    .from(schema.spots)
    .where(eq(schema.spots.id, spotId));
  if (!spot) {
    return { ok: false as const, error: "Spot not found" };
  }

  await db
    .insert(schema.saved)
    .values({ id: `saved_${randomUUID()}`, userId: user.id, spotId })
    .onConflictDoNothing();

  return { ok: true as const, spotId };
}

export async function unsaveSpot(spotId: string) {
  const user = await getOrSyncCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Unauthorized" };
  }

  const db = await getDb();
  await db
    .delete(schema.saved)
    .where(and(eq(schema.saved.userId, user.id), eq(schema.saved.spotId, spotId)));

  return { ok: true as const, spotId };
}

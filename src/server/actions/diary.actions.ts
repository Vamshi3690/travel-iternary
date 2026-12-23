"use server";

import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getOrSyncCurrentUser } from "@/server/auth/user-sync";
import { getDb, schema } from "@/server/db";
import {
  computeVerifiedTrip,
  getPublicTravelogueBySlug,
  incrementTravelogueClone,
  listPublicTravelogues,
  slugifyTravelogue,
} from "@/server/db/repositories/travelogue-repository";

const diaryTagSchema = z.object({
  id: z.string().min(1).max(120),
  label: z.string().min(1).max(120),
  type: z.enum(["place", "food", "stay"]),
});

const tripSnapshotSchema = z.object({
  name: z.string().min(1).max(80),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dayCount: z.number().int().min(1).max(7),
  stops: z.array(z.object({ placeId: z.string().min(1).max(120), day: z.number().int().min(1).max(7) })).max(50),
  stays: z.array(z.object({ id: z.string().min(1).max(120), name: z.string().max(120), area: z.string().max(120) })).max(20).optional(),
});

const upsertDiarySchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().max(120).default(""),
  body: z.string().max(20_000).default(""),
  city: z.string().max(100).default(""),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  phase: z.enum(["before", "during", "after"]).default("during"),
  mood: z.string().max(40).default(""),
  tripId: z.string().max(120).nullable().optional(),
  tags: z.array(diaryTagSchema).max(30).default([]),
  photos: z.array(z.string().max(2_000_000)).max(20).default([]),
  tripSnapshot: tripSnapshotSchema.nullable().optional(),
  authorName: z.string().max(80).optional(),
  isPublic: z.boolean().default(false),
});

export async function listDiaryEntries() {
  const user = await getOrSyncCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Unauthorized", entries: [] };
  }

  const db = await getDb();
  const entries = await db
    .select()
    .from(schema.diaryEntries)
    .where(eq(schema.diaryEntries.userId, user.id))
    .orderBy(desc(schema.diaryEntries.entryDate), desc(schema.diaryEntries.updatedAt));

  return { ok: true as const, entries, plan: user.plan };
}

export async function upsertDiaryEntry(input: z.infer<typeof upsertDiarySchema>) {
  const user = await getOrSyncCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Unauthorized" };
  }

  const parsed = upsertDiarySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: "Invalid diary entry", issues: parsed.error.issues };
  }

  const maxPhotos = user.plan === "pro" ? 20 : 4;
  if (parsed.data.photos.length > maxPhotos) {
    return {
      ok: false as const,
      error: `Your ${user.plan} plan allows up to ${maxPhotos} photos per entry.`,
    };
  }

  const db = await getDb();
  const entryId = parsed.data.id ?? `diary_${randomUUID()}`;
  const now = new Date();

  let existingSlug: string | null = null;
  let existingPublishedAt: Date | null = null;

  if (parsed.data.id) {
    const [existing] = await db
      .select({
        userId: schema.diaryEntries.userId,
        slug: schema.diaryEntries.slug,
        publishedAt: schema.diaryEntries.publishedAt,
      })
      .from(schema.diaryEntries)
      .where(eq(schema.diaryEntries.id, parsed.data.id));
    if (existing && existing.userId !== user.id) {
      return { ok: false as const, error: "Forbidden" };
    }
    existingSlug = existing?.slug ?? null;
    existingPublishedAt = existing?.publishedAt ?? null;
  }

  const authorName =
    parsed.data.authorName?.trim() ||
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.username ||
    "Wayfound Traveler";

  const tripSnapshot = parsed.data.tripSnapshot ?? null;
  const verifiedTrip = computeVerifiedTrip({ tripSnapshot, tags: parsed.data.tags });
  const slug = parsed.data.isPublic
    ? existingSlug ?? slugifyTravelogue(parsed.data.title || "travelogue", entryId)
    : existingSlug;
  const publishedAt = parsed.data.isPublic ? existingPublishedAt ?? now : null;

  const [entry] = await db
    .insert(schema.diaryEntries)
    .values({
      id: entryId,
      userId: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
      city: parsed.data.city,
      entryDate: parsed.data.entryDate,
      phase: parsed.data.phase,
      mood: parsed.data.mood,
      tripId: parsed.data.tripId ?? null,
      slug,
      authorName,
      tagsJson: parsed.data.tags,
      photosJson: parsed.data.photos,
      tripSnapshotJson: tripSnapshot,
      isPublic: parsed.data.isPublic,
      verifiedTrip,
      publishedAt,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.diaryEntries.id,
      set: {
        title: parsed.data.title,
        body: parsed.data.body,
        city: parsed.data.city,
        entryDate: parsed.data.entryDate,
        phase: parsed.data.phase,
        mood: parsed.data.mood,
        tripId: parsed.data.tripId ?? null,
        slug,
        authorName,
        tagsJson: parsed.data.tags,
        photosJson: parsed.data.photos,
        tripSnapshotJson: tripSnapshot,
        isPublic: parsed.data.isPublic,
        verifiedTrip,
        publishedAt,
        updatedAt: now,
      },
    })
    .returning();

  return {
    ok: true as const,
    entry,
    sharePath: entry.isPublic && entry.slug ? `/travelogues/${entry.slug}` : null,
  };
}

export async function deleteDiaryEntry(entryId: string) {
  const user = await getOrSyncCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Unauthorized" };
  }

  const db = await getDb();
  const [deleted] = await db
    .delete(schema.diaryEntries)
    .where(and(eq(schema.diaryEntries.id, entryId), eq(schema.diaryEntries.userId, user.id)))
    .returning({ id: schema.diaryEntries.id });

  if (!deleted) {
    return { ok: false as const, error: "Entry not found" };
  }

  return { ok: true as const, id: deleted.id };
}

export async function listPublicTraveloguesAction(limit = 24) {
  const db = await getDb();
  return listPublicTravelogues(db, limit);
}

export async function getPublicTravelogueAction(slug: string) {
  const db = await getDb();
  return getPublicTravelogueBySlug(db, slug);
}

export async function cloneTravelogueRouteAction(slug: string) {
  const db = await getDb();
  const updated = await incrementTravelogueClone(db, slug);
  if (!updated || !updated.tripSnapshot) {
    return { ok: false as const, error: "No cloneable route attached to this travelogue." };
  }
  return { ok: true as const, cloneCount: updated.cloneCount, tripSnapshot: updated.tripSnapshot };
}

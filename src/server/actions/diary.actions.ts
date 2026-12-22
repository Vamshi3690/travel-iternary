"use server";

import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getOrSyncCurrentUser } from "@/server/auth/user-sync";
import { getDb, schema } from "@/server/db";

const diaryTagSchema = z.object({
  id: z.string().min(1).max(120),
  label: z.string().min(1).max(120),
  type: z.string().min(1).max(40),
});

const upsertDiarySchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().max(120).default(""),
  body: z.string().max(20_000).default(""),
  city: z.string().max(100).default(""),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mood: z.string().max(40).default(""),
  tripId: z.string().max(120).nullable().optional(),
  tags: z.array(diaryTagSchema).max(30).default([]),
  photos: z.array(z.string().max(2_000_000)).max(20).default([]),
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

  return { ok: true as const, entries };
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

  if (parsed.data.id) {
    const [existing] = await db
      .select({ userId: schema.diaryEntries.userId })
      .from(schema.diaryEntries)
      .where(eq(schema.diaryEntries.id, parsed.data.id));
    if (existing && existing.userId !== user.id) {
      return { ok: false as const, error: "Forbidden" };
    }
  }

  const [entry] = await db
    .insert(schema.diaryEntries)
    .values({
      id: entryId,
      userId: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
      city: parsed.data.city,
      entryDate: parsed.data.entryDate,
      mood: parsed.data.mood,
      tripId: parsed.data.tripId ?? null,
      tagsJson: parsed.data.tags,
      photosJson: parsed.data.photos,
      isPublic: parsed.data.isPublic,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.diaryEntries.id,
      set: {
        title: parsed.data.title,
        body: parsed.data.body,
        city: parsed.data.city,
        entryDate: parsed.data.entryDate,
        mood: parsed.data.mood,
        tripId: parsed.data.tripId ?? null,
        tagsJson: parsed.data.tags,
        photosJson: parsed.data.photos,
        isPublic: parsed.data.isPublic,
        updatedAt: now,
      },
    })
    .returning();

  return { ok: true as const, entry };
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

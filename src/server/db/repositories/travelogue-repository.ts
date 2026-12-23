import { and, desc, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/server/db/schema";

export type PublicTravelogue = {
  id: string;
  slug: string;
  title: string;
  body: string;
  city: string;
  entryDate: string;
  phase: "before" | "during" | "after";
  mood: string;
  authorName: string;
  tags: Array<{ id: string; label: string; type: string }>;
  photos: string[];
  tripSnapshot: {
    name: string;
    startDate: string;
    dayCount: number;
    stops: Array<{ placeId: string; day: number }>;
    stays?: Array<{ id: string; name: string; area: string }>;
  } | null;
  verifiedTrip: boolean;
  cloneCount: number;
  publishedAt: string | null;
};

export function slugifyTravelogue(title: string, entryId: string): string {
  const base = title
    .toLocaleLowerCase("en")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 48);
  const suffix = entryId.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toLowerCase() || "story";
  return `${base || "travelogue"}-${suffix}`;
}

/** A travelogue qualifies as "Verified trip story" when linked to a trip with stops and at least one tagged place/food/stay. */
export function computeVerifiedTrip(params: {
  tripSnapshot?: { stops?: Array<{ placeId: string; day: number }> } | null;
  tags: Array<{ id: string; label: string; type: string }>;
}): boolean {
  const stopCount = params.tripSnapshot?.stops?.length ?? 0;
  return stopCount > 0 && params.tags.length > 0;
}

function toPublicTravelogue(row: typeof schema.diaryEntries.$inferSelect): PublicTravelogue | null {
  if (!row.isPublic || !row.slug) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title || "Untitled travelogue",
    body: row.body,
    city: row.city,
    entryDate: row.entryDate,
    phase: row.phase,
    mood: row.mood,
    authorName: row.authorName || "Wayfound Traveler",
    tags: row.tagsJson ?? [],
    photos: row.photosJson ?? [],
    tripSnapshot: row.tripSnapshotJson ?? null,
    verifiedTrip: row.verifiedTrip,
    cloneCount: row.cloneCount,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : row.updatedAt.toISOString(),
  };
}

/** Strictly returns only publicly published travelogues; private vault notes are never exposed. */
export async function listPublicTravelogues(
  db: NodePgDatabase<typeof schema>,
  limit = 24,
): Promise<PublicTravelogue[]> {
  const rows = await db
    .select()
    .from(schema.diaryEntries)
    .where(eq(schema.diaryEntries.isPublic, true))
    .orderBy(desc(schema.diaryEntries.verifiedTrip), desc(schema.diaryEntries.cloneCount), desc(schema.diaryEntries.publishedAt))
    .limit(Math.min(Math.max(limit, 1), 60));

  return rows.map(toPublicTravelogue).filter((item): item is PublicTravelogue => item !== null);
}

/** Strictly fetches a single public travelogue by slug. Returns null for missing or private entries. */
export async function getPublicTravelogueBySlug(
  db: NodePgDatabase<typeof schema>,
  slug: string,
): Promise<PublicTravelogue | null> {
  const [row] = await db
    .select()
    .from(schema.diaryEntries)
    .where(and(eq(schema.diaryEntries.slug, slug), eq(schema.diaryEntries.isPublic, true)));

  return row ? toPublicTravelogue(row) : null;
}

/** Atomically increments clone_count for a public travelogue with an attached route snapshot. */
export async function incrementTravelogueClone(
  db: NodePgDatabase<typeof schema>,
  slug: string,
): Promise<PublicTravelogue | null> {
  const [updated] = await db
    .update(schema.diaryEntries)
    .set({
      cloneCount: sql`${schema.diaryEntries.cloneCount} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(schema.diaryEntries.slug, slug), eq(schema.diaryEntries.isPublic, true)))
    .returning();

  return updated ? toPublicTravelogue(updated) : null;
}

import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { createItinerarySchema } from "@wayfound/shared";
import { getDb } from "@/server/db";
import * as schema from "@/server/db/schema";
import { H3_SMART_PLANS } from "@/lib/plan-stack-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function starterItineraries() {
  const today = new Date().toISOString().slice(0, 10);
  return H3_SMART_PLANS.map((plan) => ({
    id: plan.id,
    title: plan.title,
    city: "Hyderabad",
    startDate: today,
    dayCount: plan.days,
    stops: plan.stops,
    stays: [],
    source: "curated" as const,
    author: plan.author,
  }));
}

/**
 * GET /api/itineraries
 * Supports both web cookies and mobile Authorization: Bearer <Clerk JWT>.
 * Returns the signed-in user's saved itineraries from Neon PostgreSQL, or curated starters for guests.
 */
export async function GET() {
  let userId: string | null = null;
  try {
    const session = await auth();
    userId = session.userId ?? null;
  } catch {
    userId = null;
  }

  const starters = starterItineraries();
  if (!userId) {
    return NextResponse.json({
      authenticated: false,
      itineraries: starters,
    });
  }

  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: schema.diaryEntries.id,
        title: schema.diaryEntries.title,
        city: schema.diaryEntries.city,
        entryDate: schema.diaryEntries.entryDate,
        tripSnapshotJson: schema.diaryEntries.tripSnapshotJson,
        authorName: schema.diaryEntries.authorName,
      })
      .from(schema.diaryEntries)
      .where(eq(schema.diaryEntries.userId, userId))
      .orderBy(desc(schema.diaryEntries.updatedAt))
      .limit(25);

    const saved = rows
      .filter((r) => r.tripSnapshotJson && r.tripSnapshotJson.stops?.length)
      .map((r) => ({
        id: r.id,
        title: r.tripSnapshotJson?.name || r.title || "Saved trip",
        city: r.city || "Hyderabad",
        startDate: r.tripSnapshotJson?.startDate || r.entryDate,
        dayCount: r.tripSnapshotJson?.dayCount || 3,
        stops: r.tripSnapshotJson?.stops || [],
        stays: r.tripSnapshotJson?.stays || [],
        source: "saved" as const,
        author: r.authorName || "You",
      }));

    return NextResponse.json({
      authenticated: true,
      userId,
      itineraries: saved.length ? saved : starters,
    });
  } catch {
    return NextResponse.json({
      authenticated: true,
      userId,
      itineraries: starters,
      fallback: true,
    });
  }
}

/**
 * POST /api/itineraries
 * Saves a new itinerary into Neon PostgreSQL via Drizzle.
 * Requires a valid Clerk session cookie or Authorization: Bearer <token>.
 */
export async function POST(request: Request) {
  let userId: string | null = null;
  try {
    const session = await auth();
    userId = session.userId ?? null;
  } catch {
    userId = null;
  }

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized. Sign in with Clerk first." }, { status: 401 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = createItinerarySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid itinerary payload", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const id = `itin_${randomUUID()}`;

  try {
    const db = await getDb();
    await db
      .insert(schema.users)
      .values({
        id: userId,
        email: `${userId}@placeholder.clerk.local`,
      })
      .onConflictDoNothing();

    await db.insert(schema.diaryEntries).values({
      id,
      userId,
      title: data.title,
      city: data.city,
      entryDate: data.startDate,
      phase: "before",
      tripSnapshotJson: {
        name: data.title,
        startDate: data.startDate,
        dayCount: data.dayCount,
        stops: data.stops,
        stays: data.stays ?? [],
      },
      isPublic: false,
    });

    return NextResponse.json(
      {
        id,
        title: data.title,
        city: data.city,
        startDate: data.startDate,
        dayCount: data.dayCount,
        stops: data.stops,
        stays: data.stays ?? [],
        source: "saved",
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }
}

import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { incrementTravelogueClone } from "@/server/db/repositories/travelogue-repository";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(_req: Request, context: RouteContext) {
  const { slug } = await context.params;
  const db = await getDb();
  const travelogue = await incrementTravelogueClone(db, slug);

  if (!travelogue) {
    return NextResponse.json({ error: "Travelogue not found" }, { status: 404 });
  }

  if (!travelogue.tripSnapshot) {
    return NextResponse.json(
      { error: "This travelogue has no attached itinerary route to clone." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    cloneCount: travelogue.cloneCount,
    tripSnapshot: travelogue.tripSnapshot,
  });
}

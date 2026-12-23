import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { getPublicTravelogueBySlug } from "@/server/db/repositories/travelogue-repository";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const { slug } = await context.params;
  const db = await getDb();
  const travelogue = await getPublicTravelogueBySlug(db, slug);

  if (!travelogue) {
    return NextResponse.json({ error: "Travelogue not found" }, { status: 404 });
  }

  return NextResponse.json({ travelogue });
}

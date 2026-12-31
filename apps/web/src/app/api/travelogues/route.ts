import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { listPublicTravelogues } from "@/server/db/repositories/travelogue-repository";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const limitParam = Number(url.searchParams.get("limit") ?? 24);
  const limit = Number.isFinite(limitParam) ? limitParam : 24;

  const db = await getDb();
  const travelogues = await listPublicTravelogues(db, limit);
  return NextResponse.json({ travelogues });
}

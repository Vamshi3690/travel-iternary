import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { listPromotedCovers } from "@/server/db/repositories/ugc-repository";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawType = url.searchParams.get("entityType") ?? "place";
  const entityType = rawType === "food" || rawType === "stay" ? rawType : "place";

  const db = await getDb();
  const covers = await listPromotedCovers(db, entityType);
  return NextResponse.json({ covers });
}

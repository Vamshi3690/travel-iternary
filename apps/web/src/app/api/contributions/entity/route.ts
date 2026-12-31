import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { listEntityContributions } from "@/server/db/repositories/ugc-repository";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawType = url.searchParams.get("entityType") ?? "place";
  const entityType = rawType === "food" || rawType === "stay" ? rawType : "place";
  const entityId = url.searchParams.get("entityId")?.trim();

  if (!entityId) {
    return NextResponse.json({ error: "entityId is required" }, { status: 400 });
  }

  const db = await getDb();
  const contributions = await listEntityContributions(db, entityType, entityId);
  return NextResponse.json({ contributions });
}

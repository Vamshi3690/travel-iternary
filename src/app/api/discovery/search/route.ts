import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { searchGlobalDiscovery } from "@/server/db/repositories/discovery-repository";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const vibe = url.searchParams.get("vibe") ?? undefined;

  const db = await getDb();
  const result = await searchGlobalDiscovery(db, q, vibe);
  return NextResponse.json(result);
}

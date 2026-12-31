import { NextResponse } from "next/server";
import { STAYS_CATALOG } from "@/lib/stays-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/stays?tier=hostel_budget|boutique_mid|heritage_luxury&q=...
 * Clean JSON endpoint returning H3-indexed stays for Web and Expo Mobile apps.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tier = url.searchParams.get("tier")?.trim() ?? "";
  const q = url.searchParams.get("q")?.trim().toLocaleLowerCase() ?? "";

  const stays = STAYS_CATALOG.filter((stay) => {
    if (tier && stay.stayTier !== tier) return false;
    if (!q) return true;
    return [stay.name, stay.neighborhood, stay.routingCluster, stay.nearestMetroStation, ...stay.vibeTags]
      .join(" ")
      .toLocaleLowerCase()
      .includes(q);
  });

  return NextResponse.json({ count: stays.length, stays });
}

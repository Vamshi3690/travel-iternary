import { NextResponse } from "next/server";
import { h3Disk, h3DiskPolygons, kmBetween } from "@wayfound/shared";
import placesData from "@/data/hyderabad.json";
import foodData from "@/data/hyderabad-food.json";
import { coordsForStop } from "@/lib/plan-visuals";
import { STAYS_CATALOG } from "@/lib/stays-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/nearby?lat=17.385&lng=78.4867&k=2
 * Unified H3 Resolution-9 spatial endpoint consumed by both Web and Expo Mobile apps.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat") ?? "17.385");
  const lng = Number(url.searchParams.get("lng") ?? "78.4867");
  const k = Math.min(Math.max(Math.trunc(Number(url.searchParams.get("k") ?? "2")), 0), 4);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Invalid lat/lng query parameters" }, { status: 400 });
  }

  const { centerCell, cells } = h3Disk(lat, lng, k, 9);
  const { polygons } = h3DiskPolygons(lat, lng, k, 9);

  const origin = { lat, lng };

  const places = placesData.places
    .map((p, i) => {
      const coord = coordsForStop(p.id, i);
      return {
        id: p.id,
        name: p.name,
        kind: "place" as const,
        category: p.category,
        neighborhood: p.neighborhood,
        lat: coord.lat,
        lng: coord.lng,
        distanceKm: Math.round(kmBetween(origin, coord) * 10) / 10,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 12);

  const food = foodData.spots
    .map((f, i) => {
      const coord = coordsForStop(f.id, i);
      return {
        id: f.id,
        name: f.name,
        kind: "food" as const,
        averageCostForOne: f.averageCostForOne,
        neighborhood: f.neighborhood,
        mealSlots: f.mealSlots,
        lat: coord.lat,
        lng: coord.lng,
        distanceKm: Math.round(kmBetween(origin, coord) * 10) / 10,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 10);

  const stays = STAYS_CATALOG.map((s) => ({
    id: s.id,
    name: s.name,
    kind: "stay" as const,
    stayTier: s.stayTier,
    nightlyRateInr: s.nightlyRateInr,
    neighborhood: s.neighborhood,
    lat: s.latitude,
    lng: s.longitude,
    h3Res7: s.h3Res7,
    distanceKm: Math.round(kmBetween(origin, { lat: s.latitude, lng: s.longitude }) * 10) / 10,
  }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 6);

  return NextResponse.json({
    center: origin,
    centerCell,
    resolution: 9,
    k,
    cells,
    polygons,
    places,
    food,
    stays,
  });
}

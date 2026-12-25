import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import {
  createH3SpotSchema,
  DEFAULT_GRID_RADIUS,
  findSpotsInH3Disk,
  insertSpotWithH3,
} from "@/server/services/h3.service";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  const kParam = url.searchParams.get("k");
  const k = kParam !== null ? Number(kParam) : DEFAULT_GRID_RADIUS;

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return NextResponse.json({ error: "Valid lat query param (-90..90) is required." }, { status: 400 });
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return NextResponse.json({ error: "Valid lng query param (-180..180) is required." }, { status: 400 });
  }
  if (!Number.isFinite(k)) {
    return NextResponse.json({ error: "k must be a valid integer (0..4)." }, { status: 400 });
  }

  const db = await getDb();
  const result = await findSpotsInH3Disk(db, { lat, lng, k });
  return NextResponse.json(result);
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createH3SpotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid spot payload.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const db = await getDb();
  const created = await insertSpotWithH3(db, parsed.data);
  return NextResponse.json(created, { status: 201 });
}

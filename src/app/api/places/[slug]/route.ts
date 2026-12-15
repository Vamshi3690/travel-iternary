import { NextResponse } from "next/server";
import { initDb } from "@/server/db";
import { makePlaceRepository } from "@/server/db/repositories/place-repository";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const db = await initDb();
    const repository = makePlaceRepository(db);
    const result = await repository.getPlaceWithSpots(slug);
    if (!result) {
      return NextResponse.json({ error: `place "${slug}" not found` }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}

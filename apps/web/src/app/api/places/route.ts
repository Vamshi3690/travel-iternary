import { NextResponse } from "next/server";
import { z } from "zod";
import { initDb } from "@/server/db";
import { makePlaceRepository } from "@/server/db/repositories/place-repository";

export const runtime = "nodejs";

const querySchema = z.object({
  type: z.string().optional(),
  parentId: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
});

export async function GET(request: Request) {
  const searchParams = Object.fromEntries(new URL(request.url).searchParams.entries());
  const parsed = querySchema.safeParse(searchParams);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid query", issues: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  try {
    const db = await initDb();
    const repository = makePlaceRepository(db);
    const { places, total } = await repository.listPlaces({
      type: parsed.data.type,
      parentId: parsed.data.parentId,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });
    return NextResponse.json({ places, total, limit: parsed.data.limit, offset: parsed.data.offset });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}

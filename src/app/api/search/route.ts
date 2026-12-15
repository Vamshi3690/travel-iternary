import { NextResponse } from "next/server";
import { z } from "zod";
import { initDb } from "@/server/db";
import { makePlaceRepository } from "@/server/db/repositories/place-repository";

export const runtime = "nodejs";

const querySchema = z.object({
  q: z.string().min(1),
  limit: z.coerce.number().min(1).max(50).default(20),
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
    const results = await repository.searchPlaces(parsed.data.q, parsed.data.limit);
    return NextResponse.json({ query: parsed.data.q, results });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}

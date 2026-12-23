import { auth } from "@clerk/nextjs/server";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/server/db";
import { cityIngestRequestedEvent, inngest } from "@/server/events/client";
import { env } from "@/server/lib/env";
import { logger } from "@/server/lib/logger";

export const runtime = "nodejs";

const requestSchema = z.object({
  cityName: z.string().trim().min(2).max(100),
  countryName: z.string().trim().max(100).default(""),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid city name.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const { userId } = await auth();
  const requestId = `cityreq_${randomUUID()}`;
  const db = await getDb();

  await db.insert(schema.cityRequests).values({
    id: requestId,
    cityName: parsed.data.cityName,
    countryName: parsed.data.countryName,
    status: "queued",
  });

  let dispatchMode: "inngest" | "local_queued" = "local_queued";
  if (env().INNGEST_EVENT_KEY) {
    try {
      await inngest.send(
        cityIngestRequestedEvent.create({
          requestId,
          cityName: parsed.data.cityName,
          countryName: parsed.data.countryName,
          requestedBy: userId ?? undefined,
        }),
      );
      dispatchMode = "inngest";
    } catch (err) {
      logger.warn({ err, requestId }, "failed to dispatch city/ingest.requested to Inngest");
    }
  } else {
    logger.info(
      { requestId, cityName: parsed.data.cityName, event: "city/ingest.requested" },
      "recorded city ingest request locally (INNGEST_EVENT_KEY unset)",
    );
  }

  return NextResponse.json(
    {
      ok: true,
      requestId,
      cityName: parsed.data.cityName,
      event: "city/ingest.requested",
      mode: dispatchMode,
    },
    { status: 201 },
  );
}

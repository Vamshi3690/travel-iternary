import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrSyncCurrentUser } from "@/server/auth/user-sync";
import { getDb } from "@/server/db";
import { submitAndModerateContribution } from "@/server/db/repositories/ugc-repository";
import { inngest, ugcPhotoSubmittedEvent } from "@/server/events/client";
import { env } from "@/server/lib/env";
import { logger } from "@/server/lib/logger";
import { VIBE_TAGS } from "@/server/services/ugcModeration.service";

export const runtime = "nodejs";

const contributionSchema = z.object({
  entityType: z.enum(["place", "food", "stay"]),
  entityId: z.string().min(1).max(120),
  entityName: z.string().min(1).max(160),
  photoUrl: z
    .string()
    .min(10)
    .max(3_000_000)
    .refine(
      (val) => /^https?:\/\//.test(val) || /^data:image\/(jpeg|png|webp|avif);base64,/.test(val),
      "Photo must be an HTTP(S) URL or compressed JPEG/PNG/WebP/AVIF data URL.",
    ),
  storageKey: z.string().max(500).nullable().optional(),
  fileFingerprint: z.string().regex(/^[a-f0-9]{16,128}$/, "Invalid file fingerprint."),
  tip: z.string().trim().min(4).max(280),
  vibeTag: z.enum(VIBE_TAGS),
  licenseAccepted: z.boolean(),
  width: z.number().int().positive().max(12_000).optional(),
  height: z.number().int().positive().max(12_000).optional(),
  byteSize: z.number().int().positive().max(15_000_000).optional(),
});

export async function POST(req: Request) {
  const { isAuthenticated } = await auth();
  if (!isAuthenticated) {
    return NextResponse.json({ error: "Please sign in to contribute photos and earn rewards." }, { status: 401 });
  }

  const user = await getOrSyncCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "User profile unavailable." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = contributionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid contribution payload", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const authorHandle =
    user.username?.trim() ||
    user.firstName?.trim().toLowerCase().replace(/[^a-z0-9_]/g, "") ||
    user.email.split("@")[0].replace(/[^a-z0-9_]/gi, "") ||
    "traveler";

  const db = await getDb();
  const result = await submitAndModerateContribution(db, {
    userId: user.id,
    authorHandle,
    ...parsed.data,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  if (env().INNGEST_EVENT_KEY) {
    try {
      await inngest.send(
        ugcPhotoSubmittedEvent.create({
          contributionId: result.contribution.id,
          entityType: parsed.data.entityType,
          entityId: parsed.data.entityId,
        }),
      );
    } catch (err) {
      logger.warn({ err, id: result.contribution.id }, "failed to emit ugc/photo.submitted");
    }
  }

  return NextResponse.json(result, { status: 201 });
}

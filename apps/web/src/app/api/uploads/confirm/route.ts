import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getOrSyncCurrentUser } from "@/server/auth/user-sync";
import { getDb, schema } from "@/server/db";
import {
  confirmUploadSchema,
  createPresignedDownload,
  getPublicObjectUrl,
  isOwnedObjectKey,
  isR2Configured,
} from "@/server/storage/r2";
import { logger } from "@/server/lib/logger";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      { error: "Cloudflare R2 storage is not configured yet." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = confirmUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid confirmation payload", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  if (!isOwnedObjectKey(parsed.data.key, userId)) {
    return NextResponse.json({ error: "Forbidden object key" }, { status: 403 });
  }

  const user = await getOrSyncCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "User record unavailable" }, { status: 404 });
  }

  try {
    const db = await getDb();

    if (parsed.data.spotId) {
      const [spot] = await db
        .select({ id: schema.spots.id })
        .from(schema.spots)
        .where(eq(schema.spots.id, parsed.data.spotId));
      if (!spot) {
        return NextResponse.json({ error: "Referenced spot not found" }, { status: 404 });
      }
    }

    const publicUrl = getPublicObjectUrl(parsed.data.key);
    const storedUrl = publicUrl ?? `r2://${parsed.data.key}`;

    const [photo] = await db
      .insert(schema.photos)
      .values({
        id: `photo_${randomUUID()}`,
        spotId: parsed.data.spotId ?? null,
        uploaderId: user.id,
        url: storedUrl,
        storageKey: parsed.data.key,
        credit: parsed.data.credit ?? null,
        license: parsed.data.license ?? null,
        isCreator: user.role === "creator",
      })
      .returning();

    const downloadUrl = publicUrl ?? (await createPresignedDownload(parsed.data.key));

    return NextResponse.json({ photo, url: downloadUrl }, { status: 201 });
  } catch (err) {
    logger.error({ err, userId, key: parsed.data.key }, "failed to record R2 photo");
    return NextResponse.json({ error: "Failed to save photo metadata" }, { status: 500 });
  }
}

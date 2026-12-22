import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/server/db";
import {
  createPresignedDownload,
  deleteR2Object,
  getPublicObjectUrl,
  isR2Configured,
} from "@/server/storage/r2";
import { logger } from "@/server/lib/logger";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const db = await getDb();

  const [photo] = await db.select().from(schema.photos).where(eq(schema.photos.id, id));
  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  let url = photo.url;
  if (photo.storageKey) {
    const publicUrl = getPublicObjectUrl(photo.storageKey);
    if (publicUrl) {
      url = publicUrl;
    } else if (isR2Configured()) {
      // Private bucket photos are only accessible to their uploader via presigned GET URLs.
      const { isAuthenticated, userId } = await auth();
      if (!isAuthenticated || !userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      if (userId !== photo.uploaderId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      url = await createPresignedDownload(photo.storageKey);
    }
  }

  return NextResponse.json({ photo, url });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await getDb();

  const [photo] = await db.select().from(schema.photos).where(eq(schema.photos.id, id));
  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  if (photo.uploaderId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    if (photo.storageKey && isR2Configured()) {
      await deleteR2Object(photo.storageKey);
    }
    await db.delete(schema.photos).where(eq(schema.photos.id, id));
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    logger.error({ err, userId, photoId: id }, "failed to delete photo");
    return NextResponse.json({ error: "Failed to delete photo" }, { status: 500 });
  }
}

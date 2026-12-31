import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import {
  buildObjectKey,
  createPresignedUpload,
  isR2Configured,
  presignRequestSchema,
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

  const parsed = presignRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid upload request", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const key = buildObjectKey(userId, parsed.data.folder, parsed.data.contentType);
    const result = await createPresignedUpload({
      key,
      contentType: parsed.data.contentType,
      sizeBytes: parsed.data.sizeBytes,
    });

    return NextResponse.json(result);
  } catch (err) {
    logger.error({ err, userId }, "failed to create R2 presigned upload URL");
    return NextResponse.json({ error: "Failed to prepare upload" }, { status: 500 });
  }
}

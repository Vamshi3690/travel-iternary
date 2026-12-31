import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { env } from "@/server/lib/env";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_FOLDERS = ["diary", "avatars", "spots"] as const;
export const ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
] as const;

const CONTENT_TYPE_EXTENSIONS: Record<(typeof ALLOWED_CONTENT_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

export type UploadFolder = (typeof ALLOWED_FOLDERS)[number];
export type AllowedContentType = (typeof ALLOWED_CONTENT_TYPES)[number];

export const presignRequestSchema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.enum(ALLOWED_CONTENT_TYPES),
  sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  folder: z.enum(ALLOWED_FOLDERS).default("diary"),
});

export const confirmUploadSchema = z.object({
  key: z.string().min(1).max(500),
  spotId: z.string().min(1).max(200).optional(),
  credit: z.string().max(200).optional(),
  license: z.string().max(120).optional(),
});

let clientInstance: S3Client | null = null;
let clientCacheKey: string | null = null;

function getR2Config() {
  const { STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY, STORAGE_PUBLIC_URL } = env();
  return {
    endpoint: STORAGE_ENDPOINT,
    bucket: STORAGE_BUCKET,
    accessKeyId: STORAGE_ACCESS_KEY,
    secretAccessKey: STORAGE_SECRET_KEY,
    publicBaseUrl: STORAGE_PUBLIC_URL?.replace(/\/+$/, ""),
  };
}

/** Returns true when all required Cloudflare R2 environment variables are set. */
export function isR2Configured(): boolean {
  const cfg = getR2Config();
  return Boolean(cfg.endpoint && cfg.bucket && cfg.accessKeyId && cfg.secretAccessKey);
}

/** Singleton S3-compatible client configured for Cloudflare R2 (`region: "auto"`). */
export function getR2Client(): S3Client {
  const cfg = getR2Config();
  if (!cfg.endpoint || !cfg.bucket || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error(
      "Cloudflare R2 is not configured. Set STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_ACCESS_KEY, and STORAGE_SECRET_KEY.",
    );
  }

  const cacheKey = `${cfg.endpoint}|${cfg.accessKeyId}`;
  if (!clientInstance || clientCacheKey !== cacheKey) {
    clientInstance = new S3Client({
      region: "auto",
      endpoint: cfg.endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
    clientCacheKey = cacheKey;
  }

  return clientInstance;
}

/** Build a safe, collision-free, user-scoped object key for R2. */
export function buildObjectKey(
  userId: string,
  folder: UploadFolder,
  contentType: AllowedContentType,
): string {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeUserId) {
    throw new Error("Invalid user ID for storage key");
  }
  const ext = CONTENT_TYPE_EXTENSIONS[contentType];
  return `${folder}/${safeUserId}/${randomUUID()}.${ext}`;
}

/** Verify that an object key belongs to the given Clerk user and contains no traversal segments. */
export function isOwnedObjectKey(key: string, userId: string): boolean {
  if (!key || key.includes("..") || key.includes("\\") || key.startsWith("/")) {
    return false;
  }
  const parts = key.split("/");
  if (parts.length !== 3) return false;
  const [folder, ownerId, filename] = parts;
  if (!(ALLOWED_FOLDERS as readonly string[]).includes(folder)) return false;
  if (ownerId !== userId) return false;
  return /^[a-f0-9-]+\.(jpg|png|webp|avif|gif)$/.test(filename);
}

/** Resolve the public URL for an object key when STORAGE_PUBLIC_URL is configured. */
export function getPublicObjectUrl(key: string): string | null {
  const { publicBaseUrl } = getR2Config();
  if (!publicBaseUrl) return null;
  return `${publicBaseUrl}/${key}`;
}

/** Generate a short-lived presigned PUT URL so browsers upload directly to R2. */
export async function createPresignedUpload(options: {
  key: string;
  contentType: AllowedContentType;
  sizeBytes: number;
  expiresInSeconds?: number;
}) {
  const cfg = getR2Config();
  if (!cfg.bucket) {
    throw new Error("STORAGE_BUCKET is not configured.");
  }
  const expiresInSeconds = options.expiresInSeconds ?? 300;
  const command = new PutObjectCommand({
    Bucket: cfg.bucket,
    Key: options.key,
    ContentType: options.contentType,
    ContentLength: options.sizeBytes,
  });

  const uploadUrl = await getSignedUrl(getR2Client(), command, {
    expiresIn: expiresInSeconds,
  });

  return {
    uploadUrl,
    key: options.key,
    publicUrl: getPublicObjectUrl(options.key),
    expiresInSeconds,
  };
}

/** Generate a short-lived presigned GET URL for private R2 buckets. */
export async function createPresignedDownload(key: string, expiresInSeconds = 900): Promise<string> {
  const cfg = getR2Config();
  if (!cfg.bucket) {
    throw new Error("STORAGE_BUCKET is not configured.");
  }
  const command = new GetObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
  });

  return getSignedUrl(getR2Client(), command, { expiresIn: expiresInSeconds });
}

/** Delete an object from R2. */
export async function deleteR2Object(key: string): Promise<void> {
  const cfg = getR2Config();
  if (!cfg.bucket) {
    throw new Error("STORAGE_BUCKET is not configured.");
  }
  await getR2Client().send(
    new DeleteObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
    }),
  );
}

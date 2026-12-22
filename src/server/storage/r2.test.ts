import { afterEach, describe, expect, it, vi } from "vitest";

const originalEnv = { ...process.env };

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
  vi.resetModules();
});

describe("Cloudflare R2 storage helpers", () => {
  it("reports unconfigured when R2 env vars are missing", async () => {
    delete process.env.STORAGE_ENDPOINT;
    delete process.env.STORAGE_BUCKET;
    delete process.env.STORAGE_ACCESS_KEY;
    delete process.env.STORAGE_SECRET_KEY;

    const r2 = await import("@/server/storage/r2");
    expect(r2.isR2Configured()).toBe(false);
  });

  it("builds safe user-scoped object keys and validates ownership", async () => {
    const r2 = await import("@/server/storage/r2");
    const key = r2.buildObjectKey("user_abc123", "diary", "image/webp");

    expect(key).toMatch(/^diary\/user_abc123\/[a-f0-9-]+\.webp$/);
    expect(r2.isOwnedObjectKey(key, "user_abc123")).toBe(true);
    expect(r2.isOwnedObjectKey(key, "user_other")).toBe(false);
    expect(r2.isOwnedObjectKey("../secret/file.jpg", "user_abc123")).toBe(false);
    expect(r2.isOwnedObjectKey("diary/user_abc123/../../x.jpg", "user_abc123")).toBe(false);
  });

  it("validates upload MIME types and size limits", async () => {
    const r2 = await import("@/server/storage/r2");

    expect(
      r2.presignRequestSchema.safeParse({
        filename: "sunset.jpg",
        contentType: "image/jpeg",
        sizeBytes: 250_000,
        folder: "diary",
      }).success,
    ).toBe(true);

    expect(
      r2.presignRequestSchema.safeParse({
        filename: "script.svg",
        contentType: "image/svg+xml",
        sizeBytes: 1000,
      }).success,
    ).toBe(false);

    expect(
      r2.presignRequestSchema.safeParse({
        filename: "huge.png",
        contentType: "image/png",
        sizeBytes: r2.MAX_UPLOAD_BYTES + 1,
      }).success,
    ).toBe(false);
  });

  it("generates presigned R2 PUT and GET URLs offline", async () => {
    process.env.STORAGE_ENDPOINT = "https://0123456789abcdef.r2.cloudflarestorage.com";
    process.env.STORAGE_BUCKET = "roamly-media";
    process.env.STORAGE_ACCESS_KEY = "test-access-key";
    process.env.STORAGE_SECRET_KEY = "test-secret-key";
    process.env.STORAGE_PUBLIC_URL = "https://media.example.com/";

    const r2 = await import("@/server/storage/r2");
    expect(r2.isR2Configured()).toBe(true);

    const key = r2.buildObjectKey("user_test1", "avatars", "image/png");
    const upload = await r2.createPresignedUpload({
      key,
      contentType: "image/png",
      sizeBytes: 1024,
    });

    expect(upload.uploadUrl).toContain("0123456789abcdef.r2.cloudflarestorage.com");
    expect(upload.uploadUrl).toContain("X-Amz-Signature=");
    expect(upload.publicUrl).toBe(`https://media.example.com/${key}`);

    const downloadUrl = await r2.createPresignedDownload(key);
    expect(downloadUrl).toContain("0123456789abcdef.r2.cloudflarestorage.com");
    expect(downloadUrl).toContain("X-Amz-Signature=");
  });
});

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  /** Production PostgreSQL connection string. Local dev uses embedded PGlite when unset. */
  DATABASE_URL: z.string().url().optional(),
  /** Database URL for direct/unpooled connections (used for schema migrations on Neon). */
  DATABASE_URL_UNPOOLED: z.string().url().optional(),
  /** Svix signing secret for verifying Clerk webhook deliveries. */
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().min(1).optional(),
  /** Stripe secret API key and webhook signing secret for subscription upgrades. */
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  /** Inngest keys for background event workflows. */
  INNGEST_EVENT_KEY: z.string().min(1).optional(),
  INNGEST_SIGNING_KEY: z.string().min(1).optional(),
  /** Directory PGlite persists to in local development. */
  WAYFOUND_DB_DIR: z.string().default(".pglite"),
  /** Secret used to sign session tokens; required in production, generated in dev. */
  WAYFOUND_SECRET: z.string().min(32).optional(),
  /** Base URL of the public site (used for canonical links and emails). */
  WAYFOUND_SITE_URL: z.string().url().optional(),
  /** Log level for the structured logger. */
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  /** Optional self-hosted OSRM/Valhalla base URL for routing (default: OSM link fallback). */
  ROUTING_SERVICE_URL: z.string().url().optional(),
  /** Optional OpenAI-compatible endpoint for AI summaries (default: local extractive summarizer). */
  SUMMARY_SERVICE_URL: z.string().url().optional(),
  /** Optional Photon geocoding/search endpoint. */
  SEARCH_SERVICE_URL: z.string().url().optional(),
  /** Optional S3-compatible storage endpoint (Cloudflare R2: https://<account_id>.r2.cloudflarestorage.com). */
  STORAGE_ENDPOINT: z.string().url().optional(),
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_ACCESS_KEY: z.string().optional(),
  STORAGE_SECRET_KEY: z.string().optional(),
  /** Optional public base URL for reading uploaded objects (e.g., https://pub-xxx.r2.dev or custom domain). */
  STORAGE_PUBLIC_URL: z.string().url().optional(),
  /** Optional Sentry DSN for error reporting. */
  SENTRY_DSN: z.string().url().optional(),
});

let parsed: z.infer<typeof envSchema> | null = null;

export function env() {
  if (!parsed) {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      console.error(
        "Invalid environment:\n" +
          result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n"),
      );
      process.exit(1);
    }
    parsed = result.data;
  }
  return parsed;
}

export const isDev = () => env().NODE_ENV === "development";
export const isProd = () => env().NODE_ENV === "production";
export const isTest = () => env().NODE_ENV === "test";

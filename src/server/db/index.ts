import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { eq, sql, count, type Logger } from "drizzle-orm";
import { readdirSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { env } from "@/server/lib/env";
import { logger } from "@/server/lib/logger";
import * as schema from "@/server/db/schema";

const MIGRATIONS_DIR = join(process.cwd(), "src/server/db/migrations");

let dbInstance: NodePgDatabase<typeof schema> | null = null;
let poolInstance: Pool | null = null;
let pgliteInstance: PGlite | null = null;

/** Minimal pg-compatible client around PGlite's native query API.
 * Drizzle only calls `query(text, params)` / `query({ text, params })` at runtime,
 * so we avoid pg's wire protocol entirely (its type parser is incompatible with PGlite). */
function adaptPglite(pglite: PGlite) {
  return {
    query: (configOrText: string | { text: string; params?: unknown[] }, params?: unknown[]) => {
      const config = typeof configOrText === "string" ? { text: configOrText, params: params ?? [] } : configOrText;
      // Drizzle's pg driver uses rowMode: "array" and maps column positions to field names,
      // so PGlite must return array-shaped rows.
      return pglite.query(config.text, config.params ?? params ?? [], { rowMode: "array" }).then((result) => ({
        rows: result.rows as unknown[],
        rowCount: result.rowCount,
      }));
    },
    connect: async () => undefined,
    end: async () => {
      await pglite.close();
    },
  } as unknown as Parameters<typeof drizzle>[0];
}

/** Get the Drizzle database client, initializing it (migrations + seed) on first use. */
export async function getDb(): Promise<NodePgDatabase<typeof schema>> {
  if (dbInstance) return dbInstance;
  return initDb();
}

/** Initialize the database: connect (PGlite in dev, PostgreSQL in prod), run migrations, seed if empty. */
export async function initDb(): Promise<NodePgDatabase<typeof schema>> {
  if (dbInstance) return dbInstance;

  let client: Parameters<typeof drizzle>[0];
  if (env().DATABASE_URL) {
    poolInstance = new Pool({ connectionString: env().DATABASE_URL });
    client = poolInstance;
    logger.info("connected to production postgresql via DATABASE_URL");
  } else {
    const configuredDir = env().WAYFOUND_DB_DIR;
    const dir = isAbsolute(configuredDir) ? configuredDir : join(process.cwd(), configuredDir);
    const pglite = new PGlite(dir);
    pgliteInstance = pglite;
    client = adaptPglite(pglite);
    logger.info("using embedded PGlite at %s", dir);
  }

  dbInstance = drizzle(client as unknown as Pool, {
    schema,
    logger: {
      logQuery: (query: string, params: unknown[]) => {
        logger.debug({ query, params }, "db query");
      },
    } as Logger,
  });

  const directUrl = env().DATABASE_URL ? env().DATABASE_URL_UNPOOLED : undefined;
  let migrationPool: Pool | null = null;
  let migrationDb: NodePgDatabase<typeof schema> = dbInstance;

  if (directUrl) {
    migrationPool = new Pool({ connectionString: directUrl });
    migrationDb = drizzle(migrationPool, { schema });
  }

  try {
    await runMigrations(migrationDb);
  } finally {
    if (migrationPool) await migrationPool.end();
  }
  await seedDb(dbInstance);
  logger.info("database initialized");
  return dbInstance;
}

export async function closeDb(): Promise<void> {
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
  }
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
  dbInstance = null;
}

/** Apply pending migration files from src/server/db/migrations. Files are applied once each,
 * tracked in schema_migrations. Each migration SQL must be idempotent (CREATE TABLE IF NOT EXISTS, ...). */
async function runMigrations(db: NodePgDatabase<typeof schema>): Promise<void> {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  const appliedResult = await db.execute(sql`SELECT version FROM schema_migrations`);
  const appliedRows = (appliedResult as unknown as { rows: { version: string }[] }).rows;
  const applied = new Set(appliedRows.map((row) => row.version));

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sqlText = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
    // PGlite's extended-query parser doesn't accept SQL comments, so strip them first.
    const sqlTextWithoutComments = sqlText.replace(/--[^\n]*/g, "");
    const statements = sqlTextWithoutComments.split(";").map((statement) => statement.trim()).filter(Boolean);
    for (const statement of statements) {
      await db.execute(statement);
    }
    await db.execute(sql`INSERT INTO schema_migrations (version) VALUES (${file}) ON CONFLICT (version) DO NOTHING`);
    logger.info("applied migration %s", file);
  }
}

/** Seed reference data only when the places table is empty. Safe to run on every start. */
async function seedDb(db: NodePgDatabase<typeof schema>): Promise<void> {
  const [{ count: countryCount }] = await db.select({ count: count() }).from(schema.countries);
  if (Number(countryCount) === 0) {
    const { seedCountries, seedCities } = await import("./seed-discovery");
    if (seedCountries.length) await db.insert(schema.countries).values(seedCountries).onConflictDoNothing();
    if (seedCities.length) await db.insert(schema.cities).values(seedCities).onConflictDoNothing();
    await db.update(schema.places).set({ cityId: "city-hyderabad" }).where(eq(schema.places.slug, "hyderabad"));
    logger.info("seeded %s countries, %s cities", seedCountries.length, seedCities.length);
  }

  const [{ count: placeCount }] = await db.select({ count: count() }).from(schema.places);
  if (Number(placeCount) > 0) return;

  // Seed exports are named after the tables they insert.
  const { places: seedPlaces, spots: seedSpots, costs: seedCosts, verifications: seedVerifications, translations: seedTranslations } = await import("./seed");
  if (seedPlaces.length) await db.insert(schema.places).values(seedPlaces);
  if (seedSpots.length) await db.insert(schema.spots).values(seedSpots);
  if (seedCosts.length) await db.insert(schema.costs).values(seedCosts);
  if (seedVerifications.length) await db.insert(schema.verifications).values(seedVerifications);
  if (seedTranslations.length) await db.insert(schema.translations).values(seedTranslations);
  await db.update(schema.places).set({ cityId: "city-hyderabad" }).where(eq(schema.places.slug, "hyderabad"));
  logger.info("seeded %s places, %s spots", seedPlaces.length, seedSpots.length);
}

export async function verifyConnection(db: NodePgDatabase<typeof schema>): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1 AS ok`);
    return true;
  } catch {
    return false;
  }
}

export { schema, eq };

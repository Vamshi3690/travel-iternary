import { initDb, closeDb, schema } from "../src/server/db";
import { count } from "drizzle-orm";

async function main() {
  const db = await initDb();
  const [{ total }] = await db.select({ total: count() }).from(schema.places);
  const [{ spots }] = await db.select({ spots: count() }).from(schema.spots);
  console.log(`Seed complete. Places: ${Number(total)}, spots: ${Number(spots)}`);
  await closeDb();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

// Must run before test files import @/server/db: env() is evaluated at module scope
// (logger) and caches its result on first call.
Object.assign(process.env, {
  NODE_ENV: "test",
  WAYFOUND_DB_DIR: join(tmpdir(), `wayfound-test-${randomUUID()}`),
});

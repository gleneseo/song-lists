import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Database } from "./client.js";

/**
 * Absolute path to this package's migrations folder.
 *
 * Resolved from the module URL so it is correct whether the package is loaded
 * from source (tests, via the workspace `paths` mapping) or from `dist`
 */
const migrationsFolder = fileURLToPath(
  new URL("../migrations", import.meta.url),
);

/**
 * Applies every pending migration to `db`.
 *
 * Idempotent: drizzle records each migration it applies, so calling this
 * again on an up-to-date database is a no-op rather than a failure. It only
 * applies migrations newer than the last one it recorded and never compares
 * the files it already ran, so an edit to an applied migration (such as new
 * seed rows) is skipped; `resetDatabase` is how such an edit gets applied.
 * Intended for tests and local tooling that stand up a throwaway database;
 * production deploys run drizzle-kit against the same `migrations` folder
 */
function runMigrations(db: Database): Promise<void> {
  return migrate(db, { migrationsFolder });
}

export { migrationsFolder, runMigrations };

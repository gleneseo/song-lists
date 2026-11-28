import type { Database } from "./client.js";
import { hardenPasswords, MIN_SUFFIX_LENGTH } from "./harden.js";
import { runMigrations } from "./migrate.js";

/**
 * Throws away everything the migrations created -- the app schema and
 * Drizzle's record of which migrations ran -- then applies every migration
 * again. The database is left holding only what the migrations put there, so
 * anything added or changed since is gone.
 *
 * Dropping Drizzle's record matters: the migrator only applies files newer
 * than the last one it recorded, so seed rows added to an existing migration
 * file never reach a database that already ran it. Extensions such as pg_trgm
 * are left installed; the migration that needs one re-enables it
 * idempotently.
 */
async function resetDatabase(db: Database): Promise<void> {
  await db.execute("DROP SCHEMA IF EXISTS song_lists CASCADE");
  await db.execute("DROP SCHEMA IF EXISTS drizzle CASCADE");
  await runMigrations(db);
}

/**
 * Resets a deployed database to exactly what the migrations hold, then
 * replaces the shared seed password the way `hardenPasswords` does, since the
 * reset puts it back. Every row anyone added since is lost.
 *
 * The suffix is checked before anything is dropped, so a bad one leaves the
 * database as it was. Returns the emails of the accounts whose passwords were
 * replaced
 */
async function rebuildDatabase(
  db: Database,
  suffix: string,
): Promise<string[]> {
  if (suffix.length < MIN_SUFFIX_LENGTH) {
    throw new Error(
      `The password suffix must be at least ${String(MIN_SUFFIX_LENGTH)} characters`,
    );
  }

  await resetDatabase(db);

  return hardenPasswords(db, suffix);
}

export { rebuildDatabase, resetDatabase };

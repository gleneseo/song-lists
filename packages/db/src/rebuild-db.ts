import { createDb } from "./client.js";
import { isLocalDatabase } from "./local-database.js";
import { loadNearestEnv } from "./load-env.js";
import { rebuildDatabase } from "./rebuild.js";
import { databaseHost, isConfirmedRebuildTarget } from "./rebuild-target.js";

loadNearestEnv(process.cwd());

const {
  DATABASE_URL,
  DATABASE_URL_UNPOOLED,
  HARDEN_PASSWORD_SUFFIX,
  REBUILD_CONFIRM_HOST,
} = process.env;

/**
 * Rebuilds a deployed database from the migrations: drops everything, applies
 * every migration again, and replaces the seed passwords as `db:harden` does.
 * Every row added since the last rebuild is lost.
 *
 * Goes ahead only when REBUILD_CONFIRM_HOST names the host of the database
 * being rebuilt. Uses DATABASE_URL_UNPOOLED when it is set (Neon sets it
 * alongside the pooled DATABASE_URL), since schema changes are better made
 * over a direct connection
 */
async function main(): Promise<void> {
  if (!REBUILD_CONFIRM_HOST) {
    throw new Error(
      "REBUILD_CONFIRM_HOST environment variable is required: set it to the hostname of the database to rebuild",
    );
  }

  // A blank DATABASE_URL_UNPOOLED falls back too, not just a missing one
  const connectionString = [DATABASE_URL_UNPOOLED, DATABASE_URL].find(
    (url) => url !== undefined && url !== "",
  );

  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  if (!HARDEN_PASSWORD_SUFFIX) {
    throw new Error("HARDEN_PASSWORD_SUFFIX environment variable is required");
  }

  if (isLocalDatabase(connectionString)) {
    throw new Error(
      "Refusing to rebuild a database on localhost. Use db:reset for local development.",
    );
  }

  if (!isConfirmedRebuildTarget(connectionString, REBUILD_CONFIRM_HOST)) {
    throw new Error(
      `Refusing to rebuild ${databaseHost(connectionString) ?? "the database"}: REBUILD_CONFIRM_HOST names a different host.`,
    );
  }

  const { db, pool } = createDb({ connectionString });

  try {
    console.log(`Rebuilding ${databaseHost(connectionString) ?? ""}`);
    const emails = await rebuildDatabase(db, HARDEN_PASSWORD_SUFFIX);
    console.log(
      `Database rebuilt from the migrations; passwords replaced for ${String(emails.length)} accounts.`,
    );
  } finally {
    await pool.end();
  }
}

await main();

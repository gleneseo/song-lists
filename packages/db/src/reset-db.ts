import { createDb } from "./client.js";
import { isLocalDatabase } from "./local-database.js";
import { loadNearestEnv } from "./load-env.js";
import { resetDatabase } from "./rebuild.js";

loadNearestEnv(process.cwd());

const { DATABASE_URL } = process.env;

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

if (!isLocalDatabase(DATABASE_URL)) {
  throw new Error(
    "Refusing to reset a database that isn't on localhost. db:reset deletes every row.",
  );
}

/**
 * Resets the local database to exactly what the migrations hold (see
 * `resetDatabase`), so anything added or changed while testing is gone
 */
async function main(connectionString: string): Promise<void> {
  const { db, pool } = createDb({ connectionString });

  try {
    await resetDatabase(db);
    console.log(
      "Database reset: schema dropped and every migration reapplied.",
    );
  } finally {
    await pool.end();
  }
}

await main(DATABASE_URL);

import { createAuth } from "@song-lists/auth";
import { createDb, schema } from "@song-lists/db";
import { rebuildDatabase, resetDatabase } from "@song-lists/db/rebuild";
import { count, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { createIsolatedDatabase } from "./support/isolated-database.js";

const SUFFIX = "-a-long-secret-suffix";
const baseURL = "http://localhost:3000";
const EXTRA_EMAIL = "added-since@example.com";

describe("rebuildDatabase", () => {
  const postgres = inject("postgres");
  let db: ReturnType<typeof createDb>["db"];
  let pool: ReturnType<typeof createDb>["pool"];

  beforeAll(async () => {
    const { connectionUri } = await createIsolatedDatabase(postgres);
    ({ db, pool } = createDb({ connectionString: connectionUri }));
  });

  afterAll(async () => {
    await pool.end();
  });

  const addUser = async (): Promise<void> => {
    await db.insert(schema.users).values({
      id: crypto.randomUUID(),
      name: "Added Since",
      email: EXTRA_EMAIL,
    });
  };

  const usersWithEmail = async (email: string): Promise<number> => {
    const [row] = await db
      .select({ value: count() })
      .from(schema.users)
      .where(eq(schema.users.email, email));

    return row?.value ?? 0;
  };

  it("should leave the database alone when the suffix is too short", async () => {
    await addUser();

    const actual = rebuildDatabase(db, "short");

    await expect(actual).rejects.toThrow(/at least 7 characters/);
    expect(await usersWithEmail(EXTRA_EMAIL)).toBe(1);
  });

  it("should drop rows added since and put back every seeded account, signing in with the hardened password", async () => {
    const auth = createAuth(db, { baseURL });

    const emails = await rebuildDatabase(db, SUFFIX);

    const signedIn = await auth.api.signInEmail({
      body: { email: "ryan@seed.gleneseo.com", password: `ryan${SUFFIX}` },
    });

    expect(await usersWithEmail(EXTRA_EMAIL)).toBe(0);
    expect(emails).toHaveLength(9);
    expect(signedIn.user.email).toBe("ryan@seed.gleneseo.com");
    await expect(
      auth.api.signInEmail({
        body: { email: "ryan@seed.gleneseo.com", password: "sample-password" },
      }),
    ).rejects.toThrow();
  });
});

describe("resetDatabase", () => {
  const postgres = inject("postgres");
  let db: ReturnType<typeof createDb>["db"];
  let pool: ReturnType<typeof createDb>["pool"];

  beforeAll(async () => {
    const { connectionUri } = await createIsolatedDatabase(postgres);
    ({ db, pool } = createDb({ connectionString: connectionUri }));
  });

  afterAll(async () => {
    await pool.end();
  });

  it("should re-apply every migration, even after the record of them is changed", async () => {
    // Stands in for a migration file edited after it ran: the migrator only
    // looks at what it recorded, so a plain migrate would skip it.
    await db.execute(
      sql`UPDATE drizzle.__drizzle_migrations SET hash = 'stale'`,
    );

    await resetDatabase(db);

    const actual = await db.execute<{ hash: string }>(
      sql`SELECT hash FROM drizzle.__drizzle_migrations`,
    );

    expect(actual.rows).toHaveLength(7);
    expect(actual.rows.map(({ hash }) => hash)).not.toContain("stale");
  });
});

"use server";

import { and, count, eq, ne, sql } from "drizzle-orm";
import { schema } from "@song-lists/db";
import type { DeleteResult } from "@/lib/actions/delete-result";
import { getAdminUserId } from "@/lib/auth/admin";
import { artistDeleteBlocker } from "@/lib/artists/delete-blocker";
import { db } from "@/lib/queries/client";
import { normalizeText } from "@/lib/text/normalize";

interface UpdateArtistInput {
  artistId: number;
  name: string;
}

type UpdateArtistResult =
  | { status: "updated" }
  | { status: "duplicate"; existingName: string }
  | { status: "error"; message: string };

/** Renames an artist. Admins only; refuses a name another artist already has. */
async function updateArtist(
  input: UpdateArtistInput,
): Promise<UpdateArtistResult> {
  const userId = await getAdminUserId();

  if (!userId) {
    return { status: "error", message: "Only admins can edit artists." };
  }

  const name = normalizeText(input.name);

  if (!name) {
    return { status: "error", message: "Name is required." };
  }

  try {
    const duplicate = await db.query.artists.findFirst({
      columns: { name: true },
      where: and(
        sql`lower(${schema.artists.name}) = lower(${name})`,
        ne(schema.artists.id, input.artistId),
      ),
    });

    if (duplicate) {
      return { status: "duplicate", existingName: duplicate.name };
    }

    const updated = await db
      .update(schema.artists)
      .set({ name, updatedBy: userId, updatedAt: new Date() })
      .where(eq(schema.artists.id, input.artistId))
      .returning({ id: schema.artists.id });

    if (updated.length === 0) {
      return { status: "error", message: "That artist couldn't be found." };
    }

    return { status: "updated" };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error ? error.message : "Failed to save the artist.",
    };
  }
}

/**
 * Deletes an artist who no longer has any songs: none of their own, and none
 * they're featured on. Refuses otherwise, saying how many are left, so no
 * song is ever left without its artist or quietly changed. Admins only.
 */
async function deleteArtist(artistId: number): Promise<DeleteResult> {
  if (!(await getAdminUserId())) {
    return { status: "error", message: "Only admins can delete artists." };
  }

  try {
    return await db.transaction(async (tx) => {
      const [artist] = await tx
        .select({ id: schema.artists.id })
        .from(schema.artists)
        .where(eq(schema.artists.id, artistId))
        .for("update");

      if (!artist) {
        return { status: "error", message: "That artist couldn't be found." };
      }

      const [own] = await tx
        .select({ value: count() })
        .from(schema.songs)
        .where(eq(schema.songs.artistId, artistId));
      const [featured] = await tx
        .select({ value: count() })
        .from(schema.songFeaturedArtists)
        .where(eq(schema.songFeaturedArtists.artistId, artistId));
      const blocked = artistDeleteBlocker(
        own?.value ?? 0,
        featured?.value ?? 0,
      );

      if (blocked) {
        return { status: "error", message: blocked };
      }

      await tx.delete(schema.artists).where(eq(schema.artists.id, artistId));

      return { status: "deleted" };
    });
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error ? error.message : "Failed to delete the artist.",
    };
  }
}

export { deleteArtist, updateArtist };
export type { UpdateArtistInput, UpdateArtistResult };

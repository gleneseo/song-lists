"use server";

import { and, eq, inArray, or } from "drizzle-orm";
import { schema } from "@song-lists/db";
import type { DeleteResult } from "@/lib/actions/delete-result";
import { getAdminUserId } from "@/lib/auth/admin";
import { db } from "@/lib/queries/client";
import {
  getSongEditData,
  getSongLinks,
  type SongEditData,
} from "@/lib/queries/song-edit";
import {
  removeSongDetails,
  saveSongDetails,
} from "@/lib/queries/song-metadata";
import { findExistingSong, type ExistingSongMatch } from "@/lib/queries/songs";
import { diffIds } from "@/lib/songs/diff-ids";
import {
  cleanSongDetails,
  type SongDetailsInput,
} from "@/lib/songs/song-details-input";
import {
  resolveArtist,
  resolveCover,
  resolveProduction,
  type ArtistSelection,
  type CoverSelection,
  type ProductionSelection,
} from "@/lib/songs/resolve-selections";
import { normalizeText } from "@/lib/text/normalize";

interface UpdateSongInput {
  songId: number;
  title: string;
  /** An actual bio for the song; blank for none. */
  bio: string;
  /** Notes to remove. Any other note, including one added while the form was open, is left alone. */
  removeNoteIds: number[];
  /** A new note to add, in the editing admin's name; blank for none. */
  newNote: string;
  artist: ArtistSelection;
  featuredArtists: ArtistSelection[];
  /** Production links to keep; any current link not listed here is removed. */
  keepProductionIds: number[];
  addProduction: ProductionSelection;
  /** Original songs this one still covers; any current cover not listed here is removed. */
  keepCoverSongIds: number[];
  addCover: CoverSelection;
  listIds: number[];
  advocateUserIds: string[];
  /**
   * The album details to save, as the admin settled on them; left out to
   * keep whatever the song has. Saved as chosen by hand, so an automatic
   * lookup never replaces them.
   */
  details?: SongDetailsInput;
  /** Take the song's album details away (instead of saving `details`). */
  removeDetails?: boolean;
}

type LoadSongForEditResult =
  { status: "ok"; data: SongEditData } | { status: "error"; message: string };

type UpdateSongResult =
  | { status: "updated" }
  | {
      status: "duplicate";
      existing: Pick<ExistingSongMatch, "id" | "title" | "artistName">;
    }
  | { status: "error"; message: string };

const NOT_ADMIN = "Only admins can edit songs.";

/** Loads a song's current values and the choices for editing it. Admins only. */
async function loadSongForEdit(songId: number): Promise<LoadSongForEditResult> {
  if (!(await getAdminUserId())) {
    return { status: "error", message: NOT_ADMIN };
  }

  const data = await getSongEditData(songId);

  return data
    ? { status: "ok", data }
    : { status: "error", message: "That song couldn't be found." };
}

/**
 * Applies an admin's edits to a song: its own fields, then each linked set
 * (featured artists, productions, covers, lists, advocates) is brought in
 * line with what the form submitted. All of it happens in one transaction,
 * so a failure part-way leaves the song as it was.
 */
async function updateSong(input: UpdateSongInput): Promise<UpdateSongResult> {
  const userId = await getAdminUserId();

  if (!userId) {
    return { status: "error", message: NOT_ADMIN };
  }

  const title = normalizeText(input.title);

  if (!title) {
    return { status: "error", message: "Title is required." };
  }

  const details =
    input.details && !input.removeDetails
      ? cleanSongDetails(input.details)
      : null;

  if (details?.status === "error") {
    return { status: "error", message: details.message };
  }

  const newNote = normalizeText(input.newNote);

  if (input.artist.kind === "existing") {
    const duplicate = await findExistingSong(input.artist.id, title);

    if (duplicate.exact && duplicate.exact.id !== input.songId) {
      return {
        status: "duplicate",
        existing: {
          id: duplicate.exact.id,
          title: duplicate.exact.title,
          artistName: duplicate.exact.artistName,
        },
      };
    }
  }

  try {
    await db.transaction(async (tx) => {
      const [song] = await tx
        .select({ id: schema.songs.id })
        .from(schema.songs)
        .where(eq(schema.songs.id, input.songId))
        .for("update");

      if (!song) {
        throw new Error("That song couldn't be found.");
      }

      const newArtistsByName = new Map<string, number>();
      const artistId = await resolveArtist(
        tx,
        input.artist,
        userId,
        newArtistsByName,
      );

      const featuredArtistIds: number[] = [];
      for (const featured of input.featuredArtists) {
        const featuredArtistId = await resolveArtist(
          tx,
          featured,
          userId,
          newArtistsByName,
        );

        if (featuredArtistId !== artistId) {
          featuredArtistIds.push(featuredArtistId);
        }
      }

      const addedProductionId = await resolveProduction(
        tx,
        input.addProduction,
        userId,
      );
      const addedCoverSongId = await resolveCover(
        tx,
        input.addCover,
        userId,
        newArtistsByName,
      );

      if (addedCoverSongId === input.songId) {
        throw new Error("A song can't be a cover of itself.");
      }

      await tx
        .update(schema.songs)
        .set({
          title,
          artistId,
          bio: input.bio.trim() || null,
          updatedBy: userId,
          updatedAt: new Date(),
        })
        .where(eq(schema.songs.id, input.songId));

      if (input.removeNoteIds.length > 0) {
        await tx
          .delete(schema.songNotes)
          .where(
            and(
              eq(schema.songNotes.songId, input.songId),
              inArray(schema.songNotes.id, input.removeNoteIds),
            ),
          );
      }

      if (newNote) {
        await tx.insert(schema.songNotes).values({
          songId: input.songId,
          body: newNote,
          createdBy: userId,
          updatedBy: userId,
        });
      }

      if (input.removeDetails) {
        await removeSongDetails(tx, input.songId, userId);
      } else if (details) {
        await saveSongDetails(tx, input.songId, details.details, userId);
      }

      const links = await getSongLinks(tx, input.songId);

      await syncLinks({
        current: links.featured,
        desired: featuredArtistIds,
        remove: (ids) =>
          tx
            .delete(schema.songFeaturedArtists)
            .where(inArray(schema.songFeaturedArtists.id, ids)),
        add: (targets) =>
          tx.insert(schema.songFeaturedArtists).values(
            targets.map((target) => ({
              songId: input.songId,
              artistId: target,
              createdBy: userId,
              updatedBy: userId,
            })),
          ),
      });

      await syncLinks({
        current: links.productions,
        desired: [
          ...input.keepProductionIds,
          ...(addedProductionId === null ? [] : [addedProductionId]),
        ],
        remove: (ids) =>
          tx
            .delete(schema.songProductions)
            .where(inArray(schema.songProductions.id, ids)),
        add: (targets) =>
          tx.insert(schema.songProductions).values(
            targets.map((target) => ({
              songId: input.songId,
              productionId: target,
              createdBy: userId,
              updatedBy: userId,
            })),
          ),
      });

      await syncLinks({
        current: links.covers,
        desired: [
          ...input.keepCoverSongIds,
          ...(addedCoverSongId === null ? [] : [addedCoverSongId]),
        ],
        remove: (ids) =>
          tx
            .delete(schema.songCovers)
            .where(inArray(schema.songCovers.id, ids)),
        add: (targets) =>
          tx.insert(schema.songCovers).values(
            targets.map((target) => ({
              songId: input.songId,
              originalSongId: target,
              createdBy: userId,
              updatedBy: userId,
            })),
          ),
      });

      await syncLinks({
        current: links.lists,
        desired: input.listIds,
        remove: (ids) =>
          tx.delete(schema.listSongs).where(inArray(schema.listSongs.id, ids)),
        add: (targets) =>
          tx.insert(schema.listSongs).values(
            targets.map((target) => ({
              listId: target,
              songId: input.songId,
              createdBy: userId,
              updatedBy: userId,
            })),
          ),
      });

      await syncLinks({
        current: links.advocates,
        desired: input.advocateUserIds,
        remove: (ids) =>
          tx
            .delete(schema.songAdvocates)
            .where(inArray(schema.songAdvocates.id, ids)),
        add: (targets) =>
          tx.insert(schema.songAdvocates).values(
            targets.map((target) => ({
              songId: input.songId,
              userId: target,
              createdBy: userId,
              updatedBy: userId,
            })),
          ),
      });
    });

    return { status: "updated" };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error ? error.message : "Failed to save the song.",
    };
  }
}

/**
 * Brings one set of linked rows in line with `desired`: rows whose target
 * isn't wanted any more are deleted, and wanted targets that have no row yet
 * are inserted. Rows that are already right are left untouched.
 */
async function syncLinks<Target extends string | number>({
  current,
  desired,
  remove,
  add,
}: {
  current: { id: number; target: Target }[];
  desired: Target[];
  remove: (rowIds: number[]) => PromiseLike<unknown>;
  add: (targets: Target[]) => PromiseLike<unknown>;
}) {
  const { toRemove, toAdd } = diffIds(
    current.map((row) => row.target),
    desired,
  );

  if (toRemove.length > 0) {
    const removing = new Set(toRemove);
    await remove(
      current.filter((row) => removing.has(row.target)).map((row) => row.id),
    );
  }

  if (toAdd.length > 0) {
    await add(toAdd);
  }
}

/**
 * Deletes a song and everything that hangs off it: its notes, album details,
 * featured artists, productions, advocates, and its place on every list. A
 * cover link goes either way -- the songs this one covers, and the songs that
 * cover it -- but those other songs stay. So do the song's artist and
 * productions, even when this was their only song. Admins only; all of it
 * happens in one transaction.
 */
async function deleteSong(songId: number): Promise<DeleteResult> {
  if (!(await getAdminUserId())) {
    return { status: "error", message: "Only admins can delete songs." };
  }

  try {
    return await db.transaction(async (tx) => {
      const [song] = await tx
        .select({ id: schema.songs.id })
        .from(schema.songs)
        .where(eq(schema.songs.id, songId))
        .for("update");

      if (!song) {
        return { status: "error", message: "That song couldn't be found." };
      }

      await tx
        .delete(schema.songNotes)
        .where(eq(schema.songNotes.songId, songId));
      await tx
        .delete(schema.songMetadata)
        .where(eq(schema.songMetadata.songId, songId));
      await tx
        .delete(schema.songFeaturedArtists)
        .where(eq(schema.songFeaturedArtists.songId, songId));
      await tx
        .delete(schema.songProductions)
        .where(eq(schema.songProductions.songId, songId));
      await tx
        .delete(schema.songAdvocates)
        .where(eq(schema.songAdvocates.songId, songId));
      await tx
        .delete(schema.listSongs)
        .where(eq(schema.listSongs.songId, songId));
      await tx
        .delete(schema.songCovers)
        .where(
          or(
            eq(schema.songCovers.songId, songId),
            eq(schema.songCovers.originalSongId, songId),
          ),
        );
      // The song's search row goes with it (ON DELETE CASCADE).
      await tx.delete(schema.songs).where(eq(schema.songs.id, songId));

      return { status: "deleted" };
    });
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error ? error.message : "Failed to delete the song.",
    };
  }
}

export { deleteSong, loadSongForEdit, updateSong };
export type { LoadSongForEditResult, UpdateSongInput, UpdateSongResult };

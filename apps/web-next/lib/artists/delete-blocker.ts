import { countLabel } from "@/lib/text/count-label";

/**
 * Why an artist can't be deleted yet, or `null` when nothing stands in the
 * way: no song may be left without its artist, or quietly changed. The
 * delete action checks the database's counts; the edit form shows the same
 * message up front from the songs it already lists.
 */
function artistDeleteBlocker(
  ownSongs: number,
  featuredOn: number,
): string | null {
  if (ownSongs > 0) {
    return `This artist still has ${countLabel(ownSongs, "song")}. Delete them, or give them another artist, first.`;
  }

  if (featuredOn > 0) {
    return `This artist is still featured on ${countLabel(featuredOn, "song")}. Take them off those songs first.`;
  }

  return null;
}

export { artistDeleteBlocker };

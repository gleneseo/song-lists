import { countLabel } from "@/lib/text/count-label";

/**
 * Why a production can't be deleted yet, or `null` when no song is linked to
 * it any more, so deleting it never quietly changes a song. The delete
 * action checks the database's count; the edit form shows the same message
 * up front from the songs it already lists.
 */
function productionDeleteBlocker(songs: number): string | null {
  return songs > 0
    ? `This production is still linked to ${countLabel(songs, "song")}. Take it off those songs first.`
    : null;
}

export { productionDeleteBlocker };

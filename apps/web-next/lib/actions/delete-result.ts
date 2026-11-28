/** What deleting a song, artist, or production comes back with. */
type DeleteResult =
  { status: "deleted" } | { status: "error"; message: string };

export type { DeleteResult };

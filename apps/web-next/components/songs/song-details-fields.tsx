"use client";

import { artworkUrlAtSize } from "@song-lists/song-metadata/artwork";
import { Loader2, Sparkles, WandSparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { findSongDetails } from "@/lib/actions/find-song-details";
import { metadataCredit } from "@/lib/songs/metadata-credit";
import {
  isShowableArtwork,
  sameSongDetails,
  type SongDetailsInput,
} from "@/lib/songs/song-details-input";
import { SongArtwork } from "@/components/songs/song-artwork";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const PREVIEW_SIZE = 96;

type LookupState =
  | { status: "idle" }
  | { status: "looking" }
  | {
      status: "found";
      unchanged: boolean;
      matched: { title: string; artistName: string };
    }
  | { status: "not_found" }
  | { status: "error"; message: string };

/**
 * The lookup button's own look: a violet-to-fuchsia glow with a wand and
 * sparkles, so it reads as the button that fills the rest in for you
 */
const MAGIC_BUTTON_CLASSES =
  "h-10 gap-2 px-4 text-white shadow-md shadow-fuchsia-500/25 bg-linear-to-r from-violet-600 via-fuchsia-600 to-pink-500 hover:from-violet-500 hover:via-fuchsia-500 hover:to-pink-400 hover:text-white hover:shadow-lg hover:shadow-fuchsia-500/40 focus-visible:ring-fuchsia-500/50";

/**
 * An admin's way to fill in a song's album, year, and cover art: a button
 * that looks them up on the music services (which takes a few seconds, so
 * the form says so until the answer is back), and fields to tighten up what
 * it found -- or to fill in by hand -- before the song is saved. When
 * `hideFieldsUntilLookedUp` is set, those fields stay out of sight until a
 * lookup has come back, whatever it found.
 */
function SongDetailsFields({
  idPrefix,
  title,
  artistName,
  value,
  onChange,
  onBusyChange,
  onUseTitle,
  hideFieldsUntilLookedUp = false,
  onLookedUp,
}: {
  idPrefix: string;
  /** The song's title and artist as the form has them now, which is what is looked up. */
  title: string;
  artistName: string;
  value: SongDetailsInput;
  onChange: (details: SongDetailsInput) => void;
  /** Told when a lookup starts and ends, so the form can hold its Save button until the answer is in. */
  onBusyChange: (busy: boolean) => void;
  /** Puts a title in the form's title field, for when the service spells it differently. */
  onUseTitle: (title: string) => void;
  /** Keeps the album, year, and cover art fields hidden until a lookup has come back. */
  hideFieldsUntilLookedUp?: boolean;
  /** Told each time a lookup comes back, whether it found something, nothing, or failed. */
  onLookedUp?: () => void;
}) {
  const [lookup, setLookup] = useState<LookupState>({ status: "idle" });
  const [lookedUp, setLookedUp] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const looking = lookup.status === "looking";

  useEffect(() => {
    onBusyChange(looking);
  }, [looking, onBusyChange]);

  const canLookUp = title.trim() !== "" && artistName.trim() !== "";
  const credit = metadataCredit(value.source);
  const differentTitle =
    lookup.status === "found" && lookup.matched.title.trim() !== title.trim()
      ? lookup.matched.title
      : null;
  const showsArtwork = isShowableArtwork(value.artworkUrl);
  const showsFields = !hideFieldsUntilLookedUp || lookedUp;

  /** Marks the lookup as having come back, which is what shows the fields. */
  function settle(next: LookupState) {
    setLookup(next);
    setLookedUp(true);
    onLookedUp?.();
  }

  async function lookUp() {
    setLookup({ status: "looking" });

    try {
      const result = await findSongDetails({ title, artistName });

      if (!mounted.current) {
        return;
      }

      if (result.status === "found") {
        // Compared with what the form has now, which is what it replaces.
        const unchanged = sameSongDetails(value, result.details);

        onChange(result.details);
        settle({ status: "found", unchanged, matched: result.matched });
      } else {
        settle(
          result.status === "not_found"
            ? { status: "not_found" }
            : { status: "error", message: result.message },
        );
      }
    } catch {
      if (mounted.current) {
        settle({
          status: "error",
          message: "The lookup didn't work. Try again in a moment.",
        });
      }
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={() => void lookUp()}
          disabled={looking || !canLookUp}
          aria-busy={looking}
          className={MAGIC_BUTTON_CLASSES}
        >
          {looking ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <WandSparkles aria-hidden="true" />
          )}
          {looking ? "Looking up…" : "Look up album details"}
          <Sparkles
            className={looking ? "animate-pulse" : undefined}
            aria-hidden="true"
          />
        </Button>
        {!canLookUp && (
          <p className="text-xs text-muted-foreground">
            Give the song a title and an artist first.
          </p>
        )}
      </div>

      <div role="status" aria-live="polite" className="text-sm empty:sr-only">
        {looking && (
          <p className="text-muted-foreground">
            Looking up album details on iTunes and MusicBrainz. This can take a
            few seconds…
          </p>
        )}
        {lookup.status === "found" && (
          <p className="text-muted-foreground">
            Found &ldquo;{lookup.matched.title}&rdquo; by{" "}
            {lookup.matched.artistName}.{" "}
            {lookup.unchanged ? (
              <span className="font-medium text-green-700 dark:text-green-400">
                It matches the details already here, so there&rsquo;s nothing to
                change.
              </span>
            ) : (
              <span className="font-medium text-amber-700 dark:text-amber-400">
                Check the details below and correct anything before saving.
              </span>
            )}
          </p>
        )}
        {lookup.status === "not_found" && (
          <p className="text-muted-foreground">
            Nothing matched. You can fill the details in by hand.
          </p>
        )}
      </div>

      {differentTitle !== null && (
        <p className="text-sm">
          The service spells the title differently.{" "}
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 text-sm whitespace-normal"
            onClick={() => onUseTitle(differentTitle)}
          >
            Use &ldquo;{differentTitle}&rdquo; as the title
          </Button>
        </p>
      )}

      {lookup.status === "error" && (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {lookup.message}
        </p>
      )}

      {showsFields && (
        <div className="flex gap-4">
          {showsArtwork && (
            <SongArtwork
              key={value.artworkUrl}
              src={artworkUrlAtSize(value.artworkUrl, PREVIEW_SIZE * 2)}
              alt={
                value.albumName
                  ? `Album art for ${value.albumName}`
                  : "Album art"
              }
              size={PREVIEW_SIZE}
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${idPrefix}-album`}>Album</Label>
              <Input
                id={`${idPrefix}-album`}
                value={value.albumName}
                onChange={(event) =>
                  onChange({ ...value, albumName: event.target.value })
                }
                disabled={looking}
              />
            </div>
            <div className="flex gap-3">
              <div className="flex shrink-0 flex-col gap-2">
                <Label htmlFor={`${idPrefix}-year`}>Year</Label>
                <Input
                  id={`${idPrefix}-year`}
                  value={value.releaseYear}
                  onChange={(event) =>
                    onChange({ ...value, releaseYear: event.target.value })
                  }
                  inputMode="numeric"
                  maxLength={4}
                  className="w-20"
                  disabled={looking}
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Label htmlFor={`${idPrefix}-art`}>Cover art address</Label>
                <Input
                  id={`${idPrefix}-art`}
                  value={value.artworkUrl}
                  onChange={(event) =>
                    // Changed by hand, so it is no longer a service's.
                    onChange({
                      ...value,
                      artworkUrl: event.target.value,
                      source: null,
                      sourceTrackId: null,
                    })
                  }
                  placeholder="https://… or /album-art/name.jpg"
                  disabled={looking}
                />
              </div>
            </div>
            {credit && (
              <p className="text-xs text-muted-foreground">
                Album details via {credit}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export { SongDetailsFields };

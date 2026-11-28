"use client";

import { useState, type ReactNode } from "react";
import type { DeleteResult } from "@/lib/actions/delete-result";
import { Button } from "@/components/ui/button";

/**
 * The "Delete …" block at the foot of an admin form: an explanation, then a
 * Delete button that has to be confirmed before `deleteIt` runs. With
 * `blockedReason`, the explanation says why it can't be deleted yet and there
 * is no button.
 *
 * A refusal or failure shows right here, by the button, rather than at the
 * top of what may be a long form. `onPendingChange` tells the form when a
 * delete starts and ends, so it can hold its own buttons back meanwhile, the
 * same as `disabled` holds these back while the form saves.
 */
function DeleteSection({
  title,
  description,
  blockedReason,
  disabled,
  deleteIt,
  onDeleted,
  onPendingChange,
  fallbackError,
}: {
  title: string;
  /** What deleting takes with it; "This can't be undone." is added after it. */
  description: ReactNode;
  /** Why it can't be deleted right now, in place of the description and button. */
  blockedReason?: string | null;
  disabled: boolean;
  deleteIt: () => Promise<DeleteResult>;
  onDeleted: () => void;
  onPendingChange: (pending: boolean) => void;
  /** Shown when the delete throws without a message of its own. */
  fallbackError: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setError("");
    onPendingChange(true);

    try {
      const result = await deleteIt();

      if (result.status === "deleted") {
        onDeleted();
        return;
      }

      setConfirming(false);
      setError(result.message);
    } catch (caught) {
      setConfirming(false);
      setError(caught instanceof Error ? caught.message : fallbackError);
    } finally {
      onPendingChange(false);
    }
  }

  return (
    <section className="flex flex-col gap-2 border-t border-border pt-4">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      <p className="text-sm text-muted-foreground">
        {blockedReason ?? <>{description} This can&rsquo;t be undone.</>}
      </p>
      {error && (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {!blockedReason && (
        <div className="flex gap-2">
          {confirming ? (
            <>
              <Button
                type="button"
                variant="destructive"
                onClick={confirm}
                disabled={disabled}
              >
                Confirm delete
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirming(false)}
                disabled={disabled}
              >
                Cancel delete
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="destructive"
              onClick={() => setConfirming(true)}
              disabled={disabled}
            >
              Delete
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

export { DeleteSection };

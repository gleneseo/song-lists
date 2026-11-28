"use client";

import { useRouter } from "next/navigation";
import { useInEntityModal } from "@/components/entity-modal-context";

/**
 * Returns what to do once the song, artist, or production on screen has been
 * deleted, since it has nothing left to show.
 *
 * In a modal, it closes the modal the way closing it by hand does (stepping
 * back to the page underneath), then refreshes that page so the deleted
 * entry is gone from it. The refresh waits for the step back to land, or it
 * would refresh the modal's own route instead. On a full page, it goes to
 * the dashboard.
 */
function useLeaveDeleted(): () => void {
  const router = useRouter();
  const inModal = useInEntityModal();

  return () => {
    if (inModal) {
      window.addEventListener("popstate", () => router.refresh(), {
        once: true,
      });
      router.back();
    } else {
      // No refresh alongside: it could land on this page's own route before
      // the push does, and render the deleted entry's page, now missing. The
      // dashboard is fetched fresh anyway.
      router.push("/dashboard");
    }
  };
}

export { useLeaveDeleted };

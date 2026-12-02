"use client";

import { useEffect, useState } from "react";
import { listCovers } from "./photos";

const none = new Map<string, string>();

/**
 * Cover photo links for the garage cards, keyed by rig id. Photos belong to
 * accounts, so guests get none. A failed load also gives none: the cards
 * simply show without a photo.
 */
export function useCovers(enabled: boolean): Map<string, string> {
  const [covers, setCovers] = useState(none);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    listCovers().then(
      (loaded) => {
        if (!cancelled) setCovers(loaded);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return enabled ? covers : none;
}

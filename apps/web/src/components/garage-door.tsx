"use client";

import { cn, LogoMark } from "@rc-fleets/ui";
import { useState } from "react";
import { useGarage } from "@/lib/use-garage";

/**
 * The roll-up door from the landing page, shut over the app while the
 * garage loads and rolling up the moment it is ready. It covers the page
 * area only, so the navigation stays usable. Purely visual: each screen
 * tells screen readers that it is loading.
 */
export function GarageDoor() {
  const ready = useGarage() !== null;
  // Only a visit that began with the garage still loading gets a door.
  // Moving between pages afterwards, the garage is already there.
  const [startedShut] = useState(() => !ready);
  // Once it has rolled up, the door is taken away altogether.
  const [gone, setGone] = useState(false);
  if (!startedShut || gone) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      <div
        className={cn(
          "door-slats absolute inset-0 overflow-hidden",
          // With reduced motion there is no slide: the door just goes.
          ready && "animate-door-open motion-reduce:hidden",
        )}
        onAnimationEnd={(event) => {
          // The light on the slats also animates; only the door's own
          // roll-up finishing means it is open.
          if (ready && event.target === event.currentTarget) setGone(true);
        }}
      >
        {/* A band of light on the slats, only while the door is shut. */}
        {ready ? null : (
          <div className="absolute inset-x-0 top-0 h-1/4 animate-door-sheen bg-linear-to-b from-transparent via-fg/6 to-transparent motion-reduce:hidden" />
        )}
        {/* As tall as the visible page area, so the mark sits in its middle
            however long the page underneath is. */}
        <div className="sticky top-0 flex h-[calc(100dvh-7.5rem)] flex-col items-center justify-center gap-4 sm:h-[calc(100dvh-3.5rem)] lg:h-dvh">
          <LogoMark className="h-12 w-15" />
          <p className="font-display text-2xl font-semibold tracking-wide uppercase">
            Opening your garage
          </p>
        </div>
        {/* The door's bottom rail and handle */}
        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-border-strong" />
          <div className="hazard h-3" />
        </div>
      </div>
    </div>
  );
}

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
  if (!startedShut) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      <div
        className={cn(
          "door-slats absolute inset-0 flex flex-col items-center",
          ready && "animate-door-open motion-reduce:hidden",
        )}
      >
        <div className="absolute inset-x-0 top-0 h-1/4 animate-door-sheen bg-linear-to-b from-transparent via-fg/6 to-transparent motion-reduce:hidden" />
        <div className="sticky top-[30dvh] mt-[30dvh] flex flex-col items-center gap-4">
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

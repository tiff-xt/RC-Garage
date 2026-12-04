import type { ReactNode } from "react";
import { DueWatcher } from "@/components/due-watcher";
import { GarageDoor } from "@/components/garage-door";
import { GarageNotices } from "@/components/garage-notices";
import { GuestBanner } from "@/components/guest-banner";

/** Layout for the working screens of the app: the loading door, guest notice and a centred column. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    // Positioned, and at least as tall as the window, so the loading door
    // can cover the whole page area.
    <div className="relative min-h-[calc(100dvh-7.5rem)] sm:min-h-[calc(100dvh-3.5rem)] lg:min-h-dvh">
      <GarageDoor />
      <GuestBanner />
      <GarageNotices />
      <DueWatcher />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </div>
    </div>
  );
}

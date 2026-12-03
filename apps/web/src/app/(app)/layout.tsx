import type { ReactNode } from "react";
import { DueWatcher } from "@/components/due-watcher";
import { GarageNotices } from "@/components/garage-notices";
import { GuestBanner } from "@/components/guest-banner";

/** Layout for the working screens of the app: guest notice plus a centred column. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <GuestBanner />
      <GarageNotices />
      <DueWatcher />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </div>
    </>
  );
}

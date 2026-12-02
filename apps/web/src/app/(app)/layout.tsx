import type { ReactNode } from "react";
import { GuestBanner } from "@/components/guest-banner";

/** Layout for the working screens of the app: guest notice plus a centred column. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <GuestBanner />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </div>
    </>
  );
}

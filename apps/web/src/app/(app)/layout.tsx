import type { ReactNode } from "react";
import { GuestBanner } from "@/components/guest-banner";

/** Layout for the signed-in style app screens: banner plus a centred column. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <GuestBanner />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </div>
    </>
  );
}

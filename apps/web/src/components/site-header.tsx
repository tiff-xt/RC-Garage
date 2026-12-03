"use client";

import { brand } from "@rc-fleets/core";
import { Badge, cn, Logo } from "@rc-fleets/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAppRoute } from "@/lib/nav";
import { HeaderActions } from "./header-actions";
import { MoreMenu } from "./more-menu";
import { NavLinks } from "./nav-link";

/**
 * Sticky bar that is clear at the top of a page and turns to glass once
 * content scrolls under it (see `.site-header` in the theme). On phones it
 * holds only the mark and the More menu, and primary navigation moves to the
 * tab bar at the bottom. On wide screens every action is laid out in the bar,
 * except on the working screens, where the sidebar takes over.
 */
export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header
      className={cn(
        "site-header sticky top-0 z-40",
        isAppRoute(pathname) && "lg:hidden",
      )}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            aria-label={`${brand.name} home`}
            className="inline-flex min-h-11 items-center rounded-control"
          >
            <Logo name={brand.name} markOnlyOnMobile />
          </Link>
          {brand.stage === "beta" ? <Badge tone="info">Beta</Badge> : null}
        </div>
        <NavLinks />
        <div className="flex-1" />
        <HeaderActions />
        {/* The More menu is for small screens only. */}
        <div className="md:hidden">
          <MoreMenu />
        </div>
      </div>
    </header>
  );
}

import { brand } from "@rc-garage/core";
import { Logo } from "@rc-garage/ui";
import Link from "next/link";
import { MoreMenu } from "./more-menu";
import { NavPills } from "./nav-link";

/**
 * Sticky bar that is clear at the top of a page and turns to glass once
 * content scrolls under it (see `.site-header` in the theme). On phones it
 * holds only the mark and the More menu; primary navigation moves to the
 * tab bar at the bottom.
 */
export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          aria-label={`${brand.name} home`}
          className="inline-flex min-h-11 items-center rounded-control"
        >
          <Logo name={brand.name} markOnlyOnMobile />
        </Link>
        <NavPills />
        <MoreMenu />
      </div>
    </header>
  );
}

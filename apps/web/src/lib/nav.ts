import {
  IconHistory,
  IconHome,
  IconMessage,
  IconPackage,
  type Icon,
} from "@tabler/icons-react";

export interface NavItem {
  href: string;
  label: string;
  icon: Icon;
}

/** The four places people go most. Everything else lives in the More menu. */
export const primaryNav: readonly NavItem[] = [
  { href: "/garage", label: "Garage", icon: IconHome },
  { href: "/gear", label: "Gear", icon: IconPackage },
  { href: "/history", label: "History", icon: IconHistory },
  { href: "/chat", label: "Chat", icon: IconMessage },
];

const appPrefixes = ["/garage", "/gear", "/history", "/chat", "/settings"];

/** True on the working screens of the app, as opposed to marketing and account pages. */
export function isAppRoute(pathname: string): boolean {
  return appPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

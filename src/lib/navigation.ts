import type { Route } from "next";

export interface NavItem {
  href: Route;
  label: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/practice", label: "Practice" },
  { href: "/duel", label: "Duels" },
  { href: "/tournaments", label: "Tournaments" },
  { href: "/rankings", label: "Rankings" },
  { href: "/coach", label: "Coach" },
  { href: "/profile", label: "Profile" },
];

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

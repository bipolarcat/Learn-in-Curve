export type V4NavId = "dashboard" | "course" | "sly" | "practice" | "you";

export type V4NavItem = {
  id: V4NavId;
  href: string;
  label: string;
  /** Short glyph for the tab bar; rail uses the label. */
  icon: string;
};

export const V4_NAV_ITEMS: readonly V4NavItem[] = [
  { id: "dashboard", href: "/dashboard", label: "Dashboard", icon: "⌂" },
  { id: "course", href: "/dashboard/course", label: "Course", icon: "▣" },
  { id: "sly", href: "/dashboard/sly", label: "Sly", icon: "◎" },
  { id: "practice", href: "/dashboard/practice", label: "Practice", icon: "✎" },
  { id: "you", href: "/dashboard/you", label: "You", icon: "☺" },
] as const;

export function isV4NavActive(
  pathname: string | null | undefined,
  id: V4NavId,
): boolean {
  if (!pathname) return false;
  if (id === "dashboard") {
    return pathname === "/dashboard" || pathname === "/dashboard/";
  }
  if (id === "course") {
    return (
      pathname.startsWith("/dashboard/course") ||
      pathname.startsWith("/courses/pmq-in-5-days") ||
      pathname.startsWith("/courses/pfq-in-2-days")
    );
  }
  return pathname.startsWith(`/dashboard/${id}`);
}

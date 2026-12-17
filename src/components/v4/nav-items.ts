import type { LucideIcon } from "lucide-react";
import { BookOpen, House, PenLine, Sparkles, UserRound } from "lucide-react";

export type V4NavId = "dashboard" | "course" | "sly" | "practice" | "you";

export type V4NavItem = {
  id: V4NavId;
  href: string;
  label: string;
  icon: LucideIcon;
};

export const V4_NAV_ICON_SIZE = 20;
export const V4_NAV_ICON_STROKE = 1.75;
export const V4_NAV_ICON_STROKE_ACTIVE = 2.25;

export const V4_NAV_ITEMS: readonly V4NavItem[] = [
  { id: "dashboard", href: "/dashboard", label: "Dashboard", icon: House },
  { id: "course", href: "/dashboard/course", label: "Course", icon: BookOpen },
  { id: "sly", href: "/dashboard/sly", label: "Sly", icon: Sparkles },
  { id: "practice", href: "/dashboard/practice", label: "Practice", icon: PenLine },
  { id: "you", href: "/dashboard/you", label: "You", icon: UserRound },
] as const;

export function isV4NavActive(
  pathname: string | null | undefined,
  id: V4NavId,
): boolean {
  if (!pathname) return false;
  if (id === "dashboard") {
    return (
      pathname === "/dashboard" ||
      pathname === "/dashboard/" ||
      pathname.startsWith("/dashboard/pocket")
    );
  }
  if (id === "course") {
    return (
      pathname.startsWith("/dashboard/course") ||
      pathname.startsWith("/courses/pmq-in-5-days") ||
      pathname.startsWith("/courses/pfq-in-2-days")
    );
  }
  if (id === "you") {
    return pathname.startsWith("/dashboard/you");
  }
  return pathname.startsWith(`/dashboard/${id}`);
}

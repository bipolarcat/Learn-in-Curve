"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { V4_NAV_ITEMS, isV4NavActive } from "@/components/v4/nav-items";
import { writeV4LastNavHrefClient } from "@/lib/v4/last-nav";

/**
 * Phone bottom tab bar (LIC-218). Hidden at md+, during timed mocks, and when
 * the virtual keyboard is open (visualViewport shrink).
 */
export function TabBar() {
  const pathname = usePathname();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const inTimedMock = /\/mock(\/|$)/.test(pathname ?? "");

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => {
      // Keyboard typically shrinks the visual viewport by >150px on phones.
      const shrink = window.innerHeight - vv.height;
      setKeyboardOpen(shrink > 150);
    };
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, []);

  if (inTimedMock || keyboardOpen) return null;

  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5 items-end px-1 pt-1">
        {V4_NAV_ITEMS.map((item) => {
          const active = isV4NavActive(pathname, item.id);
          const isSly = item.id === "sly";
          return (
            <li key={item.id} className="flex justify-center">
              <Link
                href={item.href}
                onClick={() => {
                  if (item.id !== "sly") writeV4LastNavHrefClient(item.href);
                }}
                className={`flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 px-1 py-1 text-[11px] font-semibold transition-colors duration-[var(--v4-motion)] ${
                  active
                    ? "text-[color:var(--v4-green)]"
                    : "text-[color:var(--v4-ink-secondary)]"
                }`}
                aria-current={active ? "page" : undefined}
              >
                {isSly ? (
                  <span
                    className={`-mt-5 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[color:var(--v4-ground)] text-sm font-extrabold shadow-[var(--v4-shadow-soft)] ${
                      active
                        ? "bg-[color:var(--v4-green)] text-[color:var(--v4-ground)]"
                        : "bg-[color:var(--v4-sage)] text-[color:var(--v4-ink)]"
                    }`}
                  >
                    Sly
                  </span>
                ) : item.icon ? (
                  <item.icon
                    className="size-[18px]"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                ) : null}
                <span className={isSly ? "mt-0.5" : undefined}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

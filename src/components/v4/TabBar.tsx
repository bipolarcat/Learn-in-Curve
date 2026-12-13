"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { V4_NAV_ITEMS } from "@/components/v4/nav-items";
import { V4NavLink } from "@/components/v4/V4NavLink";

/**
 * Phone bottom tab bar (LIC-218 / LIC-230). Hidden at md+, during timed mocks,
 * and when the virtual keyboard is open.
 */
export function TabBar() {
  const pathname = usePathname();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const inTimedMock = /\/mock(\/|$)/.test(pathname ?? "");

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => {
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
        {V4_NAV_ITEMS.map((item) => (
          <li key={item.id} className="flex justify-center">
            <V4NavLink item={item} variant="tab" />
          </li>
        ))}
      </ul>
    </nav>
  );
}

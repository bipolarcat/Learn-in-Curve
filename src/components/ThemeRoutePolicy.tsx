"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { applyDocumentTheme } from "@/lib/theme-routes";

/**
 * Enforces light everywhere except the dashboard, the enrolled PMQ course
 * overview, and individual LOs.
 *
 * The blocking script in <head> already resolves the theme for the initial
 * load; this handles client-side navigation (where that script never re-runs)
 * and re-asserts `.dark` if anything strips it from <html>.
 */
export function ThemeRoutePolicy() {
  const pathname = usePathname();

  // Before paint on route change - no hydration impact (runs after hydrate).
  useLayoutEffect(() => {
    applyDocumentTheme(pathname);
  }, [pathname]);

  // Observers after mount only - avoid touching <html> mid-hydration.
  useEffect(() => {
    applyDocumentTheme(pathname);

    const root = document.documentElement;

    const sync = () => {
      applyDocumentTheme(pathname);
    };

    const observer = new MutationObserver(() => {
      const wantDark = applyDocumentTheme(pathname);
      const hasDark = root.classList.contains("dark");
      if (wantDark === hasDark) return;
      root.classList.toggle("dark", wantDark);
      root.style.colorScheme = wantDark ? "only dark" : "only light";
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });

    window.addEventListener("lic-theme", sync);
    window.addEventListener("storage", sync);

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => applyDocumentTheme(pathname);
    mq.addEventListener("change", onScheme);

    return () => {
      observer.disconnect();
      window.removeEventListener("lic-theme", sync);
      window.removeEventListener("storage", sync);
      mq.removeEventListener("change", onScheme);
    };
  }, [pathname]);

  return null;
}

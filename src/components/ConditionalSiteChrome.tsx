"use client";

import { usePathname } from "next/navigation";
import { useV4Flags } from "@/components/v4/V4FlagContext";
import { isV4ShellPath } from "@/lib/v4/shell-paths";

/**
 * Hides the marketing site header/footer on signed-in v4 shell routes.
 * Flag comes from the server via V4FlagProvider; path is client-side.
 */
export function useHideSiteChrome(): boolean {
  const { v4App } = useV4Flags();
  const pathname = usePathname();
  return v4App && isV4ShellPath(pathname);
}

export function ConditionalSiteChrome({
  header,
  footer,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const hide = useHideSiteChrome();

  return (
    <>
      {hide ? null : header}
      {children}
      {hide ? null : footer}
    </>
  );
}

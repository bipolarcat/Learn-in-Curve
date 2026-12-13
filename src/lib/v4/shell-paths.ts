/**
 * Paths that use the v4 app shell (header/footer replaced by tab bar / rail)
 * when `v4_app` is on.
 */
export function isV4ShellPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;

  if (/^\/dashboard(\/|$)/.test(pathname)) return true;

  // PMQ enrolled surfaces (not preview / pricing / public /pmq)
  if (/^\/courses\/pmq-in-5-days\/?$/.test(pathname)) return true;
  if (/^\/courses\/pmq-in-5-days\/lo(\/|$)/.test(pathname)) return true;

  // PFQ enrolled surfaces
  if (/^\/courses\/pfq-in-2-days\/?$/.test(pathname)) return true;
  if (/^\/courses\/pfq-in-2-days\/learn(\/|$)/.test(pathname)) return true;

  // Timed mocks keep their URLs; shell chrome still wraps when flag on
  // (tab bar hides itself during a timed mock - see TabBar).
  if (/^\/courses\/pmq-in-5-days\/mock(\/|$)/.test(pathname)) return true;
  if (/^\/courses\/pfq-in-2-days\/mock(\/|$)/.test(pathname)) return true;

  return false;
}

/** v4 destinations that require the flag; otherwise redirect to /dashboard. */
export function isV4OnlyDashboardPath(
  pathname: string | null | undefined,
): boolean {
  if (!pathname) return false;
  return (
    /^\/dashboard\/course\/?$/.test(pathname) ||
    /^\/dashboard\/practice\/?$/.test(pathname) ||
    /^\/dashboard\/sly\/?$/.test(pathname) ||
    /^\/dashboard\/you(\/|$)/.test(pathname)
  );
}

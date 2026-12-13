/**
 * Dark-mode policy. One file, four rules, no exceptions (LIC-114 / LIC-220):
 *
 *   1. Dark mode exists only on the dashboard, the signed-in PMQ course
 *      overview, and individual LO pages (plus the matching PFQ learn pages).
 *   2. Every other page - the home page and all public/marketing pages - is
 *      light, regardless of any stored preference and regardless of auth state.
 *   3. The OS `prefers-color-scheme` setting is consulted only when the user
 *      has explicitly chosen Match device. A brand-new user, or light/dark
 *      saved, never infers from the OS (LIC-107).
 *   4. A brand-new user is light.
 *
 * The preference lives on `profiles.theme_preference` (per account, survives
 * logout and a change of device) and is mirrored into a readable cookie so the
 * blocking script in the document head can resolve the theme before first
 * paint without a database round trip. See `THEME_COOKIE` below.
 *
 * Match device stores `system`. The live CHECK is still `light | dark` until
 * Sim applies the follow-up constraint. Cookie still holds `system` either way.
 */

export type ThemeChoice = "light" | "dark" | "system";

/**
 * Mirror of `profiles.theme_preference` for the current browser.
 *
 * Deliberately NOT httpOnly: the whole point is that the inline script in
 * <head> can read it synchronously before the first paint. It carries no
 * authority - middleware deletes it whenever there is no session, and every
 * dark-capable route is behind auth anyway, so a hand-edited cookie can at
 * worst tint a page the user is about to be redirected off.
 */
export const THEME_COOKIE = "lic_theme";

/** One year. The preference is durable; the cookie is only a fast cache of it. */
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function parseThemeChoice(value: unknown): ThemeChoice {
  if (value === "dark") return "dark";
  if (value === "system") return "system";
  return "light";
}

/**
 * Routes where a signed-in user may opt into dark mode.
 *
 * Dashboard, the enrolled PMQ course overview, and individual learning
 * objectives. Preview, pricing, mock, and the public `/pmq` page stay light.
 */
export function allowsDarkMode(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    /^\/dashboard(\/|$)/.test(pathname) ||
    /^\/courses\/pmq-in-5-days\/?$/.test(pathname) ||
    /^\/courses\/pmq-in-5-days\/lo\/[^/]+\/?$/.test(pathname) ||
    /^\/courses\/pfq-in-2-days\/?$/.test(pathname) ||
    /^\/courses\/pfq-in-2-days\/learn(\/|$)/.test(pathname)
  );
}

/** Read the mirrored preference from `document.cookie`. Client only. */
export function readThemeCookie(): ThemeChoice {
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|;\\s*)${THEME_COOKIE}=([^;]*)`),
    );
    return parseThemeChoice(match?.[1]);
  } catch {
    return "light";
  }
}

function osPrefersDark(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

export function choiceResolvesDark(
  pathname: string,
  choice: ThemeChoice,
): boolean {
  if (!allowsDarkMode(pathname)) return false;
  if (choice === "dark") return true;
  if (choice === "system") return osPrefersDark();
  return false;
}

/**
 * The single place `.dark` is applied.
 *
 * `color-scheme: only light|dark` rather than plain `light|dark` is load-bearing
 * - without `only`, Chrome and Edge will still auto-darken form controls and
 * scrollbars when the OS prefers dark, which reintroduces rule 3 through a side
 * door even though no CSS asks for it.
 */
export function applyDocumentTheme(pathname: string): boolean {
  const dark = choiceResolvesDark(pathname, readThemeCookie());
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "only dark" : "only light";
  return dark;
}

/**
 * Apply a toggle immediately, before the server round trip lands.
 *
 * Writes the cookie so a navigation that happens in the same breath resolves
 * the same way; `saveThemePreference` is what makes it durable and per-account.
 */
export function setDocumentTheme(next: ThemeChoice): void {
  try {
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`;
  } catch {
    /* blocked storage - the in-memory toggle below still works this session */
  }
  const pathname =
    typeof window !== "undefined" ? window.location.pathname : "";
  const dark = choiceResolvesDark(pathname, next);
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "only dark" : "only light";
  window.dispatchEvent(new CustomEvent("lic-theme", { detail: { dark } }));
}

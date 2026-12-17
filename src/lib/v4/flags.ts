/**
 * v4 feature flags (LIC-216).
 *
 * Env-driven, resolved server-side. Client code must never decide the flag on
 * its own; pages and layouts call these helpers (or `resolveV4Flags`) and pass
 * the boolean down.
 *
 * - `V4_APP_USER_IDS`: comma-separated Supabase user ids that always get v4.
 * - `V4_APP_DEFAULT`: `off` | `on`. `on` at switch-over.
 * - `V4_MOCK_USER_IDS` / `V4_MOCK_DEFAULT`: same pattern for the Phase 3 mock
 *   reskin. `v4_mock` is only ever true when `v4_app` is also true.
 * - `V4_SLY_USER_IDS` / `V4_SLY_DEFAULT`: Sly coach (LIC-245). `v4_sly` is
 *   only ever true when `v4_app` is also true. Default off.
 * - `v4_site` (LIC-256): public pages. Independent of `v4_app`. On when the
 *   signed-in user is in `V4_APP_USER_IDS`, the browser has cookie `v4_site=1`,
 *   or `V4_SITE_DEFAULT` is `on`. Signed-out visitors can have it via the cookie
 *   only (set from `/preview/v4-site` while allowlisted). No exam-week guard.
 *
 * Exam-week guard: when the default is on, a learner whose exam date is within
 * 7 days stays on the old UI unless they set cookie `lic_v4_optin=1`.
 * Allowlisted users skip the guard. This guard is for `v4_app` only.
 */

export const V4_OPTIN_COOKIE = "lic_v4_optin";

/** Preview cookie for the public site redesign. Value `1` turns it on. */
export const V4_SITE_COOKIE = "v4_site";

export type V4FlagUser = { id: string };

export type V4FlagProfile = {
  target_exam_date?: string | null;
};

/** Cookie store shape from `next/headers` cookies(), or a test double. */
export type V4CookieStore = {
  get: (name: string) => { value: string } | undefined;
};

export type V4FlagEnv = {
  V4_APP_USER_IDS?: string;
  V4_APP_DEFAULT?: string;
  V4_MOCK_USER_IDS?: string;
  V4_MOCK_DEFAULT?: string;
  V4_SLY_USER_IDS?: string;
  V4_SLY_DEFAULT?: string;
  V4_SITE_DEFAULT?: string;
};

function parseIdList(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean),
  );
}

function isDefaultOn(raw: string | undefined): boolean {
  return (raw ?? "off").trim().toLowerCase() === "on";
}

/**
 * Whole days from `now` until the exam date (YYYY-MM-DD). Null when unset or
 * unparseable. Negative means the exam date is in the past.
 */
export function daysUntilExamDate(
  examDate: string | null | undefined,
  now: Date = new Date(),
): number | null {
  if (!examDate || !/^\d{4}-\d{2}-\d{2}/.test(examDate)) return null;
  const target = new Date(`${examDate.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const start = new Date(now);
  start.setHours(12, 0, 0, 0);
  const ms = target.getTime() - start.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

function inExamWeek(
  profile: V4FlagProfile | null | undefined,
  now: Date,
): boolean {
  const days = daysUntilExamDate(profile?.target_exam_date, now);
  return days != null && days >= 0 && days <= 7;
}

function hasOptIn(cookies: V4CookieStore): boolean {
  return cookies.get(V4_OPTIN_COOKIE)?.value === "1";
}

/**
 * Pure resolver for the v4 app UI. Pass `env` and `now` in tests.
 */
export function isV4App(
  user: V4FlagUser | null | undefined,
  profile: V4FlagProfile | null | undefined,
  cookies: V4CookieStore,
  env: V4FlagEnv = process.env as V4FlagEnv,
  now: Date = new Date(),
): boolean {
  if (!user?.id) return false;

  const allowlist = parseIdList(env.V4_APP_USER_IDS);
  if (allowlist.has(user.id)) return true;

  if (!isDefaultOn(env.V4_APP_DEFAULT)) return false;

  if (inExamWeek(profile, now) && !hasOptIn(cookies)) return false;

  return true;
}

/**
 * Pure resolver for the v4 mock reskin. Requires `v4_app` first.
 */
export function isV4Mock(
  user: V4FlagUser | null | undefined,
  profile: V4FlagProfile | null | undefined,
  cookies: V4CookieStore,
  env: V4FlagEnv = process.env as V4FlagEnv,
  now: Date = new Date(),
): boolean {
  if (!isV4App(user, profile, cookies, env, now)) return false;

  const allowlist = parseIdList(env.V4_MOCK_USER_IDS);
  if (user?.id && allowlist.has(user.id)) return true;

  return isDefaultOn(env.V4_MOCK_DEFAULT);
}

/**
 * Cheap check: could this user have `v4_app` without reading profile or
 * cookies? False means the caller must not do v4 work.
 * Allowlisted ids are on. Everyone else is on only when the default is on.
 * Exam week still needs `isV4App`.
 */
export function v4AppPossiblyOn(
  userId: string | null | undefined,
  env: V4FlagEnv = process.env as V4FlagEnv,
): boolean {
  if (!userId) return false;
  if (parseIdList(env.V4_APP_USER_IDS).has(userId)) return true;
  return isDefaultOn(env.V4_APP_DEFAULT);
}

/**
 * Cheap check: could this user have `v4_sly` without reading profile or
 * cookies? False means the caller must not do any Sly work.
 */
export function v4SlyPossiblyOn(
  userId: string | null | undefined,
  env: V4FlagEnv = process.env as V4FlagEnv,
): boolean {
  if (!userId) return false;
  if (parseIdList(env.V4_SLY_USER_IDS).has(userId)) return true;
  return isDefaultOn(env.V4_SLY_DEFAULT);
}

/**
 * Sly coach (LIC-245). Requires `v4_app` first. Default off.
 */
export function isV4Sly(
  user: V4FlagUser | null | undefined,
  profile: V4FlagProfile | null | undefined,
  cookies: V4CookieStore,
  env: V4FlagEnv = process.env as V4FlagEnv,
  now: Date = new Date(),
): boolean {
  if (!isV4App(user, profile, cookies, env, now)) return false;

  const allowlist = parseIdList(env.V4_SLY_USER_IDS);
  if (user?.id && allowlist.has(user.id)) return true;

  return isDefaultOn(env.V4_SLY_DEFAULT);
}

/**
 * Public site redesign (LIC-256). Does not require `v4_app` or a session.
 * Allowlisted signed-in users are always on, so they can set the preview
 * cookie and then look at the new site signed out.
 */
export function isV4Site(
  user: V4FlagUser | null | undefined,
  cookies: V4CookieStore,
  env: V4FlagEnv = process.env as V4FlagEnv,
): boolean {
  if (user?.id && parseIdList(env.V4_APP_USER_IDS).has(user.id)) return true;
  if (cookies.get(V4_SITE_COOKIE)?.value?.trim() === "1") return true;
  return isDefaultOn(env.V4_SITE_DEFAULT);
}

/** Only a signed-in allowlisted user may set or clear the preview cookie. */
export function canSetV4SitePreview(
  user: V4FlagUser | null | undefined,
  env: V4FlagEnv = process.env as V4FlagEnv,
): boolean {
  if (!user?.id) return false;
  return parseIdList(env.V4_APP_USER_IDS).has(user.id);
}

export type V4SitePreviewDecision =
  | { ok: true; on: boolean }
  | { ok: false; status: 403 | 400 };

/** `on` query is `"1"` or `"0"`. Anyone else is refused. */
export function resolveV4SitePreview(
  user: V4FlagUser | null | undefined,
  onParam: string | null,
  env: V4FlagEnv = process.env as V4FlagEnv,
): V4SitePreviewDecision {
  if (!canSetV4SitePreview(user, env)) return { ok: false, status: 403 };
  if (onParam !== "1" && onParam !== "0") return { ok: false, status: 400 };
  return { ok: true, on: onParam === "1" };
}

const V4_SITE_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

export function v4SitePreviewCookie(on: boolean): {
  value: string;
  options: {
    path: "/";
    httpOnly: true;
    sameSite: "lax";
    secure: boolean;
    maxAge: number;
  };
} {
  return {
    value: on ? "1" : "",
    options: {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: on ? V4_SITE_COOKIE_MAX_AGE : 0,
    },
  };
}

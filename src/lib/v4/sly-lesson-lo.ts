/**
 * The PMQ lesson a learner came straight from (LIC-276).
 *
 * The v4 shell calls `syncV4SlyLessonLo` on every path change. A PMQ lesson
 * sets the LO, the Sly tab keeps it, and any other page clears it. PFQ lessons
 * and mocks never set it, because the Sly tab is PMQ.
 */

const KEY = "lic-v4-sly-lesson-lo";
const PMQ_LESSON = /^\/courses\/pmq-in-5-days\/lo\/(\d{1,2})\/?$/;
const SLY_TAB = /^\/dashboard\/sly\/?$/;

/** A number sets the LO, "keep" leaves it alone, null clears it. */
export function v4SlyLessonLoForPath(
  pathname: string | null | undefined,
): number | "keep" | null {
  const path = pathname ?? "";
  if (SLY_TAB.test(path)) return "keep";
  const lo = Number(path.match(PMQ_LESSON)?.[1] ?? NaN);
  return lo >= 1 && lo <= 24 ? lo : null;
}

export function syncV4SlyLessonLo(pathname: string | null | undefined): void {
  const next = v4SlyLessonLoForPath(pathname);
  if (next === "keep") return;
  try {
    if (next == null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, String(next));
  } catch {
    // Private mode or a full store: the Sly tab opens as a general chat.
  }
}

export function readV4SlyLessonLo(): number | null {
  try {
    const value = Number(sessionStorage.getItem(KEY) ?? NaN);
    return Number.isInteger(value) && value >= 1 && value <= 24 ? value : null;
  } catch {
    return null;
  }
}

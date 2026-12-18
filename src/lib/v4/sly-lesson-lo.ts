/**
 * Last lesson LO for the phone Sly tab (LIC-276).
 * Lesson pages write this; `/dashboard/sly` reads it once so the centre tab
 * opens with that lesson's context instead of a floating fox.
 */

const KEY = "lic-v4-sly-lesson-lo";

export function writeV4SlyLessonLo(loNumber: number): void {
  if (typeof window === "undefined") return;
  if (!Number.isInteger(loNumber) || loNumber < 1 || loNumber > 24) return;
  try {
    sessionStorage.setItem(KEY, String(loNumber));
  } catch {
    // private mode / quota
  }
}

export function readV4SlyLessonLo(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 24) return null;
    return n;
  } catch {
    return null;
  }
}

export function clearV4SlyLessonLo(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

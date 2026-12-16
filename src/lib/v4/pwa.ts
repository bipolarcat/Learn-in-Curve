/**
 * Add to Home Screen (LIC-238). Pure rules only: no database writes.
 *
 * A study day is a calendar day already stored on a course streak.
 * `longest_streak` of 2 or more means a second study day has happened.
 * Non-consecutive days are not kept as history, and this check does not
 * backfill learner rows.
 */

export const PWA_THEME_COLOR = "#0F3A27";
export const PWA_BACKGROUND_COLOR = "#FAFAF7";
export const PWA_APPLE_TITLE = "Learn in Curve";
export const PWA_HOME_PROMPT_STORAGE_KEY = "lic-pwa-home-prompt";
export const PWA_SECOND_STUDY_DAY = 2;

export const IPHONE_ADD_STEPS = [
  "Open Learn in Curve in Safari.",
  "Tap the Share button.",
  "Tap Add to Home Screen.",
  "Tap Add. The icon opens the Dashboard with no browser bars.",
] as const;

export const ANDROID_ADD_STEPS = [
  "Open Learn in Curve in Chrome.",
  "Tap the three-dot menu.",
  "Tap Add to Home screen, or Install app.",
  "Confirm. The icon opens the Dashboard with no browser bars.",
] as const;

export type PwaPlatform = "ios" | "android" | "other";

export function reachedSecondStudyDay(longestStreaks: readonly number[]): boolean {
  return longestStreaks.some(
    (n) => Number.isFinite(n) && n >= PWA_SECOND_STUDY_DAY,
  );
}

export function shouldShowHomePrompt(input: {
  eligible: boolean;
  dismissed: boolean;
  standalone: boolean;
}): boolean {
  return input.eligible && !input.dismissed && !input.standalone;
}

export function pwaPlatformFromUserAgent(
  ua: string,
  maxTouchPoints = 0,
  platform = "",
): PwaPlatform {
  const iOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (platform === "MacIntel" && maxTouchPoints > 1);
  if (iOS) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

export function readHomePromptDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PWA_HOME_PROMPT_STORAGE_KEY) === "dismissed";
  } catch {
    return false;
  }
}

export function writeHomePromptDismissed(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PWA_HOME_PROMPT_STORAGE_KEY, "dismissed");
  } catch {
    // Private mode can block storage. The prompt may show again next visit.
  }
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches
  );
}

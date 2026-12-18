/**
 * v4 /sly and homepage Sly CTAs (LIC-270 / LIC-276).
 * Signed out: live guest chat. Signed in with Sly: dashboard. Without: plans.
 */

import { PMQ_PRICING_HREF } from "@/lib/pmq/pro-intent";

export type SlyPageButton = {
  href: string;
  label: string;
};

export type SlyTutorSignedInCopy = {
  title: string;
  body: string;
  href: string;
  button: string;
};

export const SLY_DASHBOARD_HREF = "/dashboard/sly";

export type SlyAccessState = "guest" | "signed_in_with_sly" | "signed_in_no_sly";

export function slyAccessState(input: {
  isSignedIn: boolean;
  hasSlyAccess: boolean;
}): SlyAccessState {
  if (!input.isSignedIn) return "guest";
  return input.hasSlyAccess ? "signed_in_with_sly" : "signed_in_no_sly";
}

export function slyPagePrimaryButton(isSignedIn: boolean): SlyPageButton {
  if (isSignedIn) {
    return { href: SLY_DASHBOARD_HREF, label: "Open Sly" };
  }
  return { href: "#chat", label: "Ask 3 questions free" };
}

/** Signed-in window copy when the learner already has Sly. */
export const V4_SLY_SIGNED_IN_WINDOW: SlyTutorSignedInCopy = {
  title: "You're signed in.",
  body: "Sly is waiting in your dashboard.",
  href: SLY_DASHBOARD_HREF,
  button: "Open Sly",
};

/** Signed-in window copy when they need AI Pro / Sly Solo. */
export const V4_SLY_PLANS_WINDOW: SlyTutorSignedInCopy = {
  title: "Unlock Sly",
  body: "Sly comes with AI Pro. See plans to get started.",
  href: PMQ_PRICING_HREF,
  button: "See plans",
};

export function slySignedInWindowCopy(hasSlyAccess: boolean): SlyTutorSignedInCopy {
  return hasSlyAccess ? V4_SLY_SIGNED_IN_WINDOW : V4_SLY_PLANS_WINDOW;
}

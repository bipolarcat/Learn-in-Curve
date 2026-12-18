/**
 * v4 /sly primary button (LIC-270).
 * Signed out stays the guest chat. Signed in opens the dashboard Sly page,
 * which already decides who can use Sly.
 */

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

export function slyPagePrimaryButton(isSignedIn: boolean): SlyPageButton {
  if (isSignedIn) {
    return { href: SLY_DASHBOARD_HREF, label: "Open Sly" };
  }
  return { href: "#chat", label: "Ask 3 questions free" };
}

export const V4_SLY_SIGNED_IN_WINDOW: SlyTutorSignedInCopy = {
  title: "You're signed in.",
  body: "Sly is waiting in your dashboard.",
  href: SLY_DASHBOARD_HREF,
  button: "Open Sly",
};

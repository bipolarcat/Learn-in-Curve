import { v4SiteLinks } from "@/components/v4-site/links";

/** Signed-in public actions both open the learner dashboard (LIC-263). */
export const V4_SITE_DASHBOARD_HREF = "/dashboard";

export type V4SiteAccountLink = {
  href: string;
  label: string;
};

/**
 * Pill nav text link and the dark button, plus the footer button.
 * Signed out stays Sign in and Start free. Signed in swaps both to the dashboard.
 */
export function v4SiteAccountLinks(signedIn: boolean): {
  text: V4SiteAccountLink;
  button: V4SiteAccountLink;
} {
  if (signedIn) {
    return {
      text: { href: V4_SITE_DASHBOARD_HREF, label: "Dashboard" },
      button: { href: V4_SITE_DASHBOARD_HREF, label: "Continue learning" },
    };
  }
  return {
    text: { href: v4SiteLinks.signIn, label: "Sign in" },
    button: { href: v4SiteLinks.startFree, label: "Start free" },
  };
}

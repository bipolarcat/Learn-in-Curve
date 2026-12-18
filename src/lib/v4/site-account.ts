import { v4SiteLinks } from "@/components/v4-site/links";

/** Signed-in public actions both open the learner dashboard (LIC-263). */
export const V4_SITE_DASHBOARD_HREF = "/dashboard";

export type V4SiteAccountLink = {
  href: string;
  label: string;
};

/**
 * Public nav actions. Signed out: Sign in and Start free.
 * Signed in: one button, Dashboard. No duplicate text link.
 */
export function v4SiteAccountLinks(signedIn: boolean): {
  text: V4SiteAccountLink | null;
  button: V4SiteAccountLink;
} {
  if (signedIn) {
    return {
      text: null,
      button: { href: V4_SITE_DASHBOARD_HREF, label: "Dashboard" },
    };
  }
  return {
    text: { href: v4SiteLinks.signIn, label: "Sign in" },
    button: { href: v4SiteLinks.startFree, label: "Start free" },
  };
}

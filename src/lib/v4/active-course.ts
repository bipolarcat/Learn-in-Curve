import { PMQ_SLUG } from "@/lib/pmq/constants";
import { PFQ_SLUG } from "@/lib/pfq/constants";

/** Cookie options for the active-course choice (LIC-227). */
export const ACTIVE_COURSE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const ACTIVE_COURSE_COOKIE = "lic_active_course";

/** Middleware sets this so Server Components can follow the URL, not a stale cookie. */
export const LIC_PATHNAME_HEADER = "x-lic-pathname";

export type ActiveCourseSlug = typeof PMQ_SLUG | typeof PFQ_SLUG;

const KNOWN = new Set<string>([PMQ_SLUG, PFQ_SLUG]);

export type OwnedCourseOption = {
  slug: string;
  title: string;
};

export function isActiveCourseSlug(value: unknown): value is ActiveCourseSlug {
  return typeof value === "string" && KNOWN.has(value);
}

export function resolveActiveCourseSlug(
  owned: OwnedCourseOption[],
  cookieValue: string | undefined | null,
  pathSlug?: string | null,
): ActiveCourseSlug | null {
  if (owned.length === 0) return null;

  if (isActiveCourseSlug(pathSlug)) {
    const fromPath = owned.find((c) => c.slug === pathSlug);
    if (fromPath) return fromPath.slug as ActiveCourseSlug;
  }

  if (isActiveCourseSlug(cookieValue)) {
    const match = owned.find((c) => c.slug === cookieValue);
    if (match) return match.slug as ActiveCourseSlug;
  }

  const pmq = owned.find((c) => c.slug === PMQ_SLUG);
  if (pmq) return PMQ_SLUG;

  return owned[0].slug as ActiveCourseSlug;
}

/**
 * Label the switcher from the URL when this is a course page the user owns.
 * Server `activeSlug` lags on hard loads and on a persistent shell.
 */
export function displayActiveCourseSlug(
  owned: OwnedCourseOption[],
  serverSlug: string | null | undefined,
  pathname: string | null | undefined,
): string | null {
  const fromPath = courseSlugFromPathname(pathname);
  if (fromPath && owned.some((c) => c.slug === fromPath)) return fromPath;
  if (serverSlug && owned.some((c) => c.slug === serverSlug)) return serverSlug;
  return resolveActiveCourseSlug(owned, serverSlug, fromPath);
}

export function switcherLabel(
  owned: OwnedCourseOption[],
  serverSlug: string | null | undefined,
  pathname: string | null | undefined,
): string | null {
  const slug = displayActiveCourseSlug(owned, serverSlug, pathname);
  if (!slug) return null;
  return owned.find((c) => c.slug === slug)?.title ?? null;
}

/**
 * Course implied by the URL. Lesson, overview and mock pages belong to a
 * course; dashboard tabs do not.
 */
export function courseSlugFromPathname(
  pathname: string | null | undefined,
): ActiveCourseSlug | null {
  if (!pathname) return null;
  if (
    pathname === `/courses/${PMQ_SLUG}` ||
    pathname.startsWith(`/courses/${PMQ_SLUG}/`)
  ) {
    return PMQ_SLUG;
  }
  if (
    pathname === `/courses/${PFQ_SLUG}` ||
    pathname.startsWith(`/courses/${PFQ_SLUG}/`)
  ) {
    return PFQ_SLUG;
  }
  return null;
}

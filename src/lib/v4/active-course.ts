import { PMQ_SLUG } from "@/lib/pmq/constants";
import { PFQ_SLUG } from "@/lib/pfq/constants";

export const ACTIVE_COURSE_COOKIE = "lic_active_course";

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
): ActiveCourseSlug | null {
  if (owned.length === 0) return null;

  if (isActiveCourseSlug(cookieValue)) {
    const match = owned.find((c) => c.slug === cookieValue);
    if (match) return match.slug as ActiveCourseSlug;
  }

  const pmq = owned.find((c) => c.slug === PMQ_SLUG);
  if (pmq) return PMQ_SLUG;

  return owned[0].slug as ActiveCourseSlug;
}

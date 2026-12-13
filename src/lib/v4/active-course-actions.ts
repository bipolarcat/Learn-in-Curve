"use server";

import { cookies } from "next/headers";
import {
  ACTIVE_COURSE_COOKIE,
  isActiveCourseSlug,
} from "@/lib/v4/active-course";

/** Persist the learner's course choice (1 year). */
export async function setActiveCourse(
  slug: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isActiveCourseSlug(slug)) {
    return { ok: false, error: "Unknown course." };
  }
  const store = await cookies();
  store.set(ACTIVE_COURSE_COOKIE, slug, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return { ok: true };
}

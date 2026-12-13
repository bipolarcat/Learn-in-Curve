import { cache } from "react";
import { cookies, headers } from "next/headers";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getUserCourses } from "@/lib/courses";
import { getUserProfile } from "@/lib/profile";
import {
  ACTIVE_COURSE_COOKIE,
  courseSlugFromPathname,
  LIC_PATHNAME_HEADER,
  resolveActiveCourseSlug,
  type OwnedCourseOption,
} from "@/lib/v4/active-course";

export type V4ShellData = {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  examDate: string | null;
};

export async function loadV4ShellData(
  supabase: SupabaseClient,
  user: User,
): Promise<V4ShellData> {
  void supabase;
  const headerList = await headers();
  const pathname = headerList.get(LIC_PATHNAME_HEADER) ?? "";
  return loadCachedV4ShellData(user.id, pathname);
}

const loadCachedV4ShellData = cache(async (
  userId: string,
  pathname: string,
): Promise<V4ShellData> => {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user || user.id !== userId) {
    return { courses: [], activeSlug: null, examDate: null };
  }

  const [courses, profile, cookieStore] = await Promise.all([
    getUserCourses(userId, supabase),
    getUserProfile(supabase, user),
    cookies(),
  ]);

  const options: OwnedCourseOption[] = courses.map((c) => ({
    slug: c.slug,
    title: c.name,
  }));

  const activeSlug = resolveActiveCourseSlug(
    options,
    cookieStore.get(ACTIVE_COURSE_COOKIE)?.value,
    courseSlugFromPathname(pathname),
  );

  return {
    courses: options,
    activeSlug,
    examDate: profile.target_exam_date,
  };
});

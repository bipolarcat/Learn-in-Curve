import { cookies } from "next/headers";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getUserCourses } from "@/lib/courses";
import { getUserProfile } from "@/lib/profile";
import {
  ACTIVE_COURSE_COOKIE,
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
  const [courses, profile, cookieStore] = await Promise.all([
    getUserCourses(user.id, supabase),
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
  );

  return {
    courses: options,
    activeSlug,
    examDate: profile.target_exam_date,
  };
}

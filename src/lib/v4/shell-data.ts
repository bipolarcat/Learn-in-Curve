import { cache } from "react";
import { cookies, headers } from "next/headers";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getUserCourses } from "@/lib/courses";
import { getUserProfile } from "@/lib/profile";
import { DEFAULT_AVATAR_ID, type AvatarId } from "@/lib/avatars";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { getSlyEntitlement } from "@/lib/pmq/queries";
import { canAccessSlyFromFeature } from "@/lib/pmq/tiers";
import { getDisplayFullName } from "@/lib/user-display";
import {
  ACTIVE_COURSE_COOKIE,
  courseSlugFromPathname,
  LIC_PATHNAME_HEADER,
  resolveActiveCourseSlug,
  type OwnedCourseOption,
} from "@/lib/v4/active-course";
import {
  V4_SIDEBAR_COOKIE,
  parseSidebarCollapsed,
} from "@/lib/v4/sidebar-pref";

export type V4ShellLearner = {
  name: string;
  avatarId: AvatarId;
  /** Can open Sly. The recent-chats list stays empty until sly_sessions exists. */
  slyUnlocked: boolean;
};

export type V4ShellData = {
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  examDate: string | null;
  sidebarCollapsed: boolean;
  learner: V4ShellLearner;
};

function emptyShell(): V4ShellData {
  return {
    courses: [],
    activeSlug: null,
    examDate: null,
    sidebarCollapsed: false,
    learner: {
      name: "You",
      avatarId: DEFAULT_AVATAR_ID,
      slyUnlocked: false,
    },
  };
}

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
    return emptyShell();
  }

  const [courses, profile, cookieStore, slyEntitlement] = await Promise.all([
    getUserCourses(userId, supabase),
    getUserProfile(supabase, user),
    cookies(),
    getSlyEntitlement(supabase, userId, PMQ_COURSE_ID),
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
    sidebarCollapsed: parseSidebarCollapsed(
      cookieStore.get(V4_SIDEBAR_COOKIE)?.value,
    ),
    learner: {
      name: getDisplayFullName({
        profileFirstName: profile.first_name,
        profileLastName: profile.last_name,
        user,
      }),
      avatarId: profile.avatar_id,
      slyUnlocked: canAccessSlyFromFeature(slyEntitlement?.feature),
    },
  };
});

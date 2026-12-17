import { cache } from "react";
import { cookies } from "next/headers";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/profile";
import { isV4App, isV4Mock, isV4Sly, isV4Site } from "@/lib/v4/flags";

export type ResolvedV4Flags = {
  userId: string | null;
  v4App: boolean;
  v4Mock: boolean;
  v4Sly: boolean;
  v4Site: boolean;
  targetExamDate: string | null;
};

/**
 * Server-only: session + profile + cookies → v4 flag state.
 * Signed-out visitors never get the app flags. `v4Site` can still be on
 * from the preview cookie or `V4_SITE_DEFAULT`.
 */
export const resolveV4Flags = cache(async (): Promise<ResolvedV4Flags> => {
  const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);

  if (!user) {
    return {
      userId: null,
      v4App: false,
      v4Mock: false,
      v4Sly: false,
      v4Site: isV4Site(null, cookieStore),
      targetExamDate: null,
    };
  }

  const supabase = await createClient();
  const profile = await getUserProfile(supabase, user);

  const targetExamDate = profile.target_exam_date;
  const v4App = isV4App(user, profile, cookieStore);
  const v4Mock = isV4Mock(user, profile, cookieStore);
  const v4Sly = isV4Sly(user, profile, cookieStore);
  const v4Site = isV4Site(user, cookieStore);

  return {
    userId: user.id,
    v4App,
    v4Mock,
    v4Sly,
    v4Site,
    targetExamDate,
  };
});

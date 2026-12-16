import { cache } from "react";
import { cookies } from "next/headers";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/profile";
import { isV4App, isV4Mock, isV4Sly } from "@/lib/v4/flags";

export type ResolvedV4Flags = {
  userId: string | null;
  v4App: boolean;
  v4Mock: boolean;
  v4Sly: boolean;
  targetExamDate: string | null;
};

/**
 * Server-only: session + profile + cookies → v4 flag state.
 * Signed-out visitors always get both flags false.
 */
export const resolveV4Flags = cache(async (): Promise<ResolvedV4Flags> => {
  const user = await getCurrentUser();

  if (!user) {
    return {
      userId: null,
      v4App: false,
      v4Mock: false,
      v4Sly: false,
      targetExamDate: null,
    };
  }

  const supabase = await createClient();
  const [profile, cookieStore] = await Promise.all([
    getUserProfile(supabase, user),
    cookies(),
  ]);

  const targetExamDate = profile.target_exam_date;
  const v4App = isV4App(user, profile, cookieStore);
  const v4Mock = isV4Mock(user, profile, cookieStore);
  const v4Sly = isV4Sly(user, profile, cookieStore);

  return {
    userId: user.id,
    v4App,
    v4Mock,
    v4Sly,
    targetExamDate,
  };
});

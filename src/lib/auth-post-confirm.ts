import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_AUTH_NEXT_PATH, getSafeNextPath } from "@/lib/auth-next";
import { PMQ_COURSE_ID, pmqLoHref } from "@/lib/pmq/constants";
import { getCourseCompletion } from "@/lib/pmq/queries";

/** Lesson 1 welcome strip after email confirm for brand-new PMQ learners. */
export const POST_CONFIRM_LESSON1_PATH = `${pmqLoHref(1)}?welcome=1`;

/**
 * Where to send someone after email confirm / check-inbox Continue.
 *
 * Explicit next (anything other than the default dashboard) wins.
 * New users with zero PMQ progress go to Lesson 1 with the welcome strip.
 * Everyone else keeps the dashboard.
 */
export async function resolvePostConfirmPath(
  supabase: SupabaseClient,
  userId: string,
  requestedNext: string | null | undefined,
): Promise<string> {
  const next = getSafeNextPath(requestedNext);
  if (next !== DEFAULT_AUTH_NEXT_PATH) return next;

  try {
    const completion = await getCourseCompletion(
      supabase,
      userId,
      PMQ_COURSE_ID,
    );
    if (completion.percentExact === 0) {
      return POST_CONFIRM_LESSON1_PATH;
    }
  } catch (err) {
    console.error("[auth] post-confirm progress check failed", err);
  }

  return DEFAULT_AUTH_NEXT_PATH;
}

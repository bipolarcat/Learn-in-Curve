import { revalidatePath } from "next/cache";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { v4AppPossiblyOn } from "@/lib/v4/flags";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { syncMistakesDeck } from "@/lib/v4/mistakes-deck-sync";
import { settleMistakesDeckWork } from "@/lib/v4/practice-deck-guard";

export const V4_PRACTICE_HREF = "/dashboard/practice";
export const V4_POCKET_HREF = "/dashboard/pocket";

/** Bust the client cache for surfaces that read the Mistakes deck. */
export function revalidateV4PracticeSurfaces() {
  revalidatePath(V4_PRACTICE_HREF);
  revalidatePath(V4_POCKET_HREF);
}

/**
 * Pull new misses into the deck, then drop the cached Practice tab.
 * Called from quiz, mock and retry actions. Never throws: a deck failure
 * must not turn an already-saved answer or mock into an error.
 * No-op when `v4_app` is off, so flag-off quizzes stay as they are.
 */
export async function refreshLearnerMistakesDeck(
  course: "pmq" | "pfq",
  userId?: string,
): Promise<void> {
  // A throw here used to fail an answer or mock that was already saved.
  await settleMistakesDeckWork(() =>
    refreshLearnerMistakesDeckBody(course, userId),
  );
}

async function refreshLearnerMistakesDeckBody(
  course: "pmq" | "pfq",
  userId?: string,
): Promise<void> {
  // Flag off, and the default still off: no profile read and no deck write.
  if (userId && !v4AppPossiblyOn(userId)) return;

  const flags = await resolveV4Flags();
  if (!flags.v4App) return;

  const user = await getCurrentUser();
  if (!user) return;

  const supabase = await createClient();
  const tier =
    course === "pfq"
      ? await getPfqTier(supabase, user.id)
      : await getPmqTier(supabase, user.id);

  await syncMistakesDeck({
    supabase,
    userId: user.id,
    course,
    courseId: course === "pfq" ? PFQ_COURSE_ID : PMQ_COURSE_ID,
    tier,
  });
  revalidateV4PracticeSurfaces();
}

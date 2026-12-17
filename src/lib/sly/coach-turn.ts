/**
 * Builds the v4 Sly coach prompt for one turn (LIC-245).
 * Caller must already know `v4_sly` is on. Returns null on failure so the
 * existing tutor prompt can stay in place.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { loNumberFromLabel } from "@/lib/pmq/lo-number";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { createServiceClient } from "@/lib/supabase/admin";
import { loadLoContent } from "@/lib/tutor/loadLoContent";
import { buildSlyCoachPrompt } from "@/lib/sly/coach-prompt";
import {
  deckRetryOffer,
  formatRetryCoachSection,
  pickPacingLo,
  recallRetryOffer,
  slyPacingMode,
} from "@/lib/sly/retry-pacing";
import { readRetrySignals } from "@/lib/sly/retry-loop";
import {
  buildContextPack,
  courseLoNumber,
  licLoFromUnknown,
  resolveCoachLoNumber,
  type ContextPackMastery,
} from "@/lib/sly/context-pack";
import {
  masteryComputedAtIsFresh,
  type MasteryBand,
} from "@/lib/sly/mastery";
import { runMasteryJob } from "@/lib/sly/mastery-job";

const QUESTION_ID_LIMIT = 12;

const BANDS = new Set<MasteryBand>([
  "not_started",
  "weak",
  "shaky",
  "strong",
]);

async function newestMasteryComputedAt(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("learner_lo_mastery")
    .select("computed_at")
    .eq("user_id", userId)
    .order("computed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const value = data.computed_at as unknown;
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  return null;
}

async function readLoMastery(
  supabase: SupabaseClient,
  userId: string,
  courseId: string,
  loNumber: number,
): Promise<ContextPackMastery | null> {
  const { data, error } = await supabase
    .from("learner_lo_mastery")
    .select("lo_number, score, band, item_count")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .eq("lo_number", loNumber)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const band = data.band as MasteryBand;
  if (!BANDS.has(band)) return null;
  return {
    loNumber: data.lo_number as number,
    score: data.score as number,
    band,
    itemCount: data.item_count as number,
  };
}

async function listQuestionIds(
  supabase: SupabaseClient,
  courseId: string,
  loNumber: number,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("questions")
    .select("id, learning_objective")
    .eq("course_id", courseId);
  if (error) {
    console.error("sly question ids:", error.message);
    return [];
  }
  const ids: string[] = [];
  for (const row of data ?? []) {
    if (loNumberFromLabel(row.learning_objective) !== loNumber) continue;
    ids.push(String(row.id));
    if (ids.length >= QUESTION_ID_LIMIT) break;
  }
  return ids;
}

export type SlyCoachPrompt = {
  prompt: string;
  /** LO the pack names. 1 to 24. A fresh learner is always 1. */
  loNumber: number;
};

export async function slyCoachSystemPrompt(input: {
  supabase: SupabaseClient;
  userId: string;
  courseId: string;
  loNumber: number;
  feature: string | null | undefined;
  /**
   * Page-aware help names the LO on the page (LIC-247). Do not remap a
   * fresh learner to LO 1 for that turn.
   */
  pinRequestedLo?: boolean;
}): Promise<SlyCoachPrompt | null> {
  try {
    let admin: SupabaseClient | null = null;
    try {
      admin = createServiceClient();
    } catch {
      admin = null;
    }
    // Recompute only on the first backfill, or when the newest row is
    // 15 minutes old or older. A fresh profile skips the full answer scan.
    let newest: string | null = null;
    let masteryKnown = false;
    let profileFresh = false;
    try {
      newest = await newestMasteryComputedAt(input.supabase, input.userId);
      masteryKnown = true;
      profileFresh = masteryComputedAtIsFresh(newest, Date.now());
    } catch (err) {
      console.error("sly mastery freshness:", err);
      profileFresh = false;
    }
    if (!profileFresh) {
      await runMasteryJob({
        supabase: input.supabase,
        userId: input.userId,
        feature: input.feature,
        v4Sly: true,
        admin,
      });
      try {
        newest = await newestMasteryComputedAt(input.supabase, input.userId);
        masteryKnown = true;
      } catch (err) {
        console.error("sly mastery freshness:", err);
      }
    }
    const hasMasteryRows = masteryKnown && newest != null;
    const pinnedLo = input.pinRequestedLo
      ? courseLoNumber(input.loNumber)
      : null;
    const loNumber =
      pinnedLo ??
      (masteryKnown
        ? resolveCoachLoNumber({
            requestedLo: input.loNumber,
            hasMasteryRows,
          })
        : (courseLoNumber(input.loNumber) ?? 1));
    let lo = licLoFromUnknown(loadLoContent(loNumber));
    if (!lo && loNumber !== 1) {
      lo = licLoFromUnknown(loadLoContent(1));
    }
    const resolvedLo =
      lo && courseLoNumber(lo.loNumber) ? lo.loNumber : loNumber;
    const [mastery, questionIds] = await Promise.all([
      hasMasteryRows
        ? readLoMastery(
            input.supabase,
            input.userId,
            input.courseId,
            resolvedLo,
          )
        : Promise.resolve(null),
      listQuestionIds(input.supabase, input.courseId, resolvedLo),
    ]);
    const pack = buildContextPack({
      lo,
      mastery,
      questionIds,
      freshLearner: masteryKnown && !hasMasteryRows,
    });
    const retrySection = await retrySectionForCoach({
      supabase: input.supabase,
      userId: input.userId,
      courseId: input.courseId,
    });
    return {
      prompt: buildSlyCoachPrompt(pack, retrySection),
      loNumber: pack.loNumber,
    };
  } catch (err) {
    console.error("sly coach prompt:", err);
    return null;
  }
}

function coachCourse(courseId: string): "pmq" | "pfq" | null {
  if (courseId === PMQ_COURSE_ID) return "pmq";
  if (courseId === PFQ_COURSE_ID) return "pfq";
  return null;
}

async function retrySectionForCoach(input: {
  supabase: SupabaseClient;
  userId: string;
  courseId: string;
}): Promise<string | null> {
  const course = coachCourse(input.courseId);
  if (!course) return null;
  try {
    const now = new Date();
    const signals = await readRetrySignals({
      supabase: input.supabase,
      userId: input.userId,
      course,
      courseId: input.courseId,
      now,
    });
    const mode = slyPacingMode(signals.daysUntilExam);
    const total = course === "pfq" ? 10 : 24;
    const planOrder = Array.from({ length: total }, (_, index) => index + 1);
    const favouredLo =
      mode === "exam_week" || signals.bands.length === 0
        ? null
        : pickPacingLo({
            mode,
            planOrder,
            sealed: new Set(),
            bands: signals.bands,
          });
    const offerText = signals.deckMissedAt
      ? deckRetryOffer(signals.deckMissedAt, now)
      : signals.recall
        ? recallRetryOffer(signals.recall, now)
        : null;
    return formatRetryCoachSection({
      mode,
      course,
      offerText,
      favouredLo,
    });
  } catch (err) {
    console.error("sly retry loop:", err);
    return null;
  }
}

/**
 * Today's plan size and next step for a reminder email.
 * Same rules as the Dashboard plan. No model call.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { PMQ_COURSE_ID, PMQ_DAY_LOS, PMQ_SECTION_COUNT } from "@/lib/pmq/constants";
import {
  getCompletedSectionIds,
  getLoStageReachedMap,
  getPmqSections,
  getPmqTier,
  getUserCourseStats,
} from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { getPfqLesson } from "@/lib/pfq/content";
import {
  getPfqReachedCountFromProgress,
  type PfqStageSignals,
} from "@/lib/pfq/lesson-stages";
import { PFQ_OBJECTIVES } from "@/lib/pfq/outcomes";
import { pfqCourseId, pfqSectionId } from "@/lib/pfq/section-ids";
import { countDueRetries } from "@/lib/v4/mistakes-deck-sync";
import {
  getPfqObjectiveQuizScores,
  getPmqLoQuizScores,
} from "@/lib/v4/quiz-scores";
import {
  buildSlyPlan,
  SLY_PLAN_RETRIES_ENABLED,
  type SlyPlanCourse,
} from "@/lib/v4/sly-plan";
import {
  v4CommandWordsHref,
  v4LoHref,
  v4MockHref,
  v4PricingHref,
} from "@/lib/v4/lo-href";
import { reminderBodyFromPlan } from "@/lib/v4/study-reminder-copy";

export async function pickReminderCourse(
  supabase: SupabaseClient,
  userId: string,
): Promise<SlyPlanCourse> {
  const [pmq, pfq] = await Promise.all([
    getUserCourseStats(supabase, userId, PMQ_COURSE_ID),
    getUserCourseStats(supabase, userId, pfqCourseId()),
  ]);
  const pmqAt = pmq.last_activity_date ?? "";
  const pfqAt = pfq.last_activity_date ?? "";
  if (pfqAt && pfqAt > pmqAt) return "pfq";
  return "pmq";
}

function planLinks(course: SlyPlanCourse) {
  return {
    loHref: (n: number, s: number) => v4LoHref(course, n, s),
    practiceHref: "/dashboard/practice",
    mockHref: v4MockHref(course),
    commandWordsHref: v4CommandWordsHref(course),
    pricingHref: v4PricingHref(course),
  };
}

async function planForPmq(
  supabase: SupabaseClient,
  userId: string,
  examDate: string,
  now: Date,
) {
  const [sections, completedIds, stageMap, scores, tier, retriesDueCount] =
    await Promise.all([
      getPmqSections(supabase),
      getCompletedSectionIds(supabase, userId),
      getLoStageReachedMap(supabase, userId),
      getPmqLoQuizScores(supabase, userId),
      getPmqTier(supabase, userId),
      countDueRetries(supabase, userId, "pmq", now),
    ]);

  const sealedLoNumbers = sections
    .filter((section) => completedIds.includes(section.id))
    .map((section) => section.order_index);
  const stageReachedByLo: Record<number, number> = {};
  for (const section of sections) {
    stageReachedByLo[section.order_index] = stageMap[section.id] ?? 0;
  }

  return buildSlyPlan({
    course: "pmq",
    tier,
    today: now,
    examDate,
    totalLos: PMQ_SECTION_COUNT,
    sealedLoNumbers,
    stageReachedByLo,
    quizScores: scores,
    planOrder: Object.values(PMQ_DAY_LOS).flat(),
    retriesDueCount,
    retriesEnabled: SLY_PLAN_RETRIES_ENABLED,
    ...planLinks("pmq"),
  });
}

async function planForPfq(
  supabase: SupabaseClient,
  userId: string,
  examDate: string,
  now: Date,
) {
  const sectionIds = Array.from({ length: 10 }, (_, index) =>
    pfqSectionId(index + 1),
  );
  const [tier, scores, retriesDueCount, progress] = await Promise.all([
    getPfqTier(supabase, userId),
    getPfqObjectiveQuizScores(supabase, userId),
    countDueRetries(supabase, userId, "pfq", now),
    supabase
      .from("section_progress")
      .select(
        "section_id, checklist_state, completed_at, orient_reached_at, learn_reached_at, apply_reached_at, quiz_completed_at",
      )
      .eq("user_id", userId)
      .in("section_id", sectionIds),
  ]);

  if (progress.error) {
    throw new Error(progress.error.message);
  }

  const bySection = new Map(
    (progress.data ?? []).map((row) => [row.section_id as string, row]),
  );
  const sealedLoNumbers: number[] = [];
  const stageReachedByLo: Record<number, number> = {};

  for (let n = 1; n <= 10; n += 1) {
    const lesson = getPfqLesson(n);
    const total = lesson?.progress_checkpoint.length ?? 0;
    const sectionId = pfqSectionId(n);
    const row = bySection.get(sectionId) as
      | (PfqStageSignals & {
          checklist_state?: number[] | null;
        })
      | undefined;
    stageReachedByLo[n] = getPfqReachedCountFromProgress(row ?? null);
    const checklist = Array.isArray(row?.checklist_state)
      ? row.checklist_state
      : [];
    const completed =
      Boolean(row?.completed_at) || (total > 0 && checklist.length >= total);
    if (completed) sealedLoNumbers.push(n);
  }

  return buildSlyPlan({
    course: "pfq",
    tier,
    today: now,
    examDate,
    totalLos: 10,
    sealedLoNumbers,
    stageReachedByLo,
    quizScores: scores,
    planOrder: PFQ_OBJECTIVES.map((objective) => objective.objective),
    retriesDueCount,
    retriesEnabled: SLY_PLAN_RETRIES_ENABLED,
    ...planLinks("pfq"),
  });
}

export async function loadReminderStudy(
  supabase: SupabaseClient,
  userId: string,
  examDate: string,
  now: Date,
): Promise<{ planMinutes: number; nextLabel: string } | null> {
  try {
    const course = await pickReminderCourse(supabase, userId);
    const plan =
      course === "pfq"
        ? await planForPfq(supabase, userId, examDate, now)
        : await planForPmq(supabase, userId, examDate, now);
    return reminderBodyFromPlan(plan.items, course);
  } catch (err) {
    console.error(
      "[study-reminders] plan load failed",
      userId,
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

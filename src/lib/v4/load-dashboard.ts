import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  getPmqSections,
  getLoStageReachedMap,
  getCompletedSectionIds,
  getUserCourseStats,
  getPmqTier,
} from "@/lib/pmq/queries";
import { PMQ_COURSE_ID, PMQ_DAY_LOS, PMQ_SECTION_COUNT } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID, PFQ_SLUG } from "@/lib/pfq/constants";
import { getPfqDashboardCardState } from "@/lib/pfq/lesson-actions";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { PFQ_OBJECTIVES } from "@/lib/pfq/outcomes";
import { pfqSectionId } from "@/lib/pfq/section-ids";
import { getUserProfile } from "@/lib/profile";
import type { UserProfile } from "@/types/profile";
import type { OwnedCourseOption } from "@/lib/v4/active-course";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import {
  buildSlyPlan,
  continueLoDuringExamWeek,
  nextStageIndex,
  SLY_PLAN_RETRIES_ENABLED,
  type SlyPlanCourse,
  type SlyPlanResult,
  type SlyPlanTier,
} from "@/lib/v4/sly-plan";
import { buildWeekStrip, type WeekStripDay } from "@/lib/v4/week-strip";
import {
  getPmqLoQuizScores,
  getPfqObjectiveQuizScores,
} from "@/lib/v4/quiz-scores";
import {
  v4CommandWordsHref,
  v4ContinueLabel,
  v4LoHref,
  v4MockHref,
  v4PricingHref,
} from "@/lib/v4/lo-href";
import { LO_STAGE_COUNT } from "@/lib/pmq/lo-stages";
import { countDueRetries } from "@/lib/v4/mistakes-deck-sync";
import {
  leadOfferFromSignals,
  pacingLoFromSignals,
  readRetrySignals,
} from "@/lib/sly/retry-loop";
import { daysUntilExamDate } from "@/lib/v4/flags";
import { loadHomeScreenPromptEligible } from "@/lib/v4/home-screen-prompt";
import { loadStudySettings } from "@/lib/v4/study-settings";
import { timed } from "@/lib/v4/server-timing";

export type V4ContinueState = {
  href: string;
  label: string;
  loNumber: number | null;
} | null;

/** Cheap header + exam card. No quiz scores, no deck sync, no Sly Plan. */
export type V4DashboardFastModel = {
  course: SlyPlanCourse;
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  profile: UserProfile;
  examDate: string | null;
  daysUntilExam: number | null;
  sealedCount: number;
  totalLos: number;
  examPassedPrompt: boolean;
  showDatePrompt: boolean;
};

/** Plan, Continue, week strip. Deck sync stays on Practice (LIC-232). */
export type V4DashboardSlowModel = {
  course: SlyPlanCourse;
  tier: SlyPlanTier;
  plan: SlyPlanResult;
  week: WeekStripDay[];
  continueStudy: V4ContinueState;
  /** True after a second study day. The card still hides once dismissed. */
  showHomeScreenPrompt: boolean;
};

export type V4DashboardModel = V4DashboardFastModel &
  V4DashboardSlowModel & {
    courseTitle: string;
    email: string;
  };

function courseKind(slug: string | null): SlyPlanCourse {
  return slug === PFQ_SLUG ? "pfq" : "pmq";
}

/**
 * Exam week keeps Continue only for an LO already started (LIC-242).
 * Outside exam week the existing next-LO fallback is unchanged.
 */
function continueForPlan(
  course: SlyPlanCourse,
  plan: SlyPlanResult,
  planOrder: number[],
  sealedLoNumbers: number[],
  stageReachedByLo: Record<number, number>,
  fallback: V4ContinueState,
): V4ContinueState {
  if (plan.state !== "exam_week") return fallback;
  const lo = continueLoDuringExamWeek(
    planOrder,
    sealedLoNumbers,
    stageReachedByLo,
  );
  if (lo == null) return null;
  const stage = nextStageIndex(stageReachedByLo[lo] ?? 0);
  return {
    loNumber: lo,
    href: v4LoHref(course, lo, stage),
    label: v4ContinueLabel(course, lo, stage),
  };
}

export async function loadV4DashboardFast(
  supabase: SupabaseClient,
  user: User,
): Promise<V4DashboardFastModel> {
  return timed("dashboard.fast.total", async () => {
    const [shell, profile] = await timed("dashboard.fast.shell+profile", () =>
      Promise.all([
        loadV4ShellData(supabase, user),
        getUserProfile(supabase, user),
      ]),
    );

    const course = courseKind(shell.activeSlug);
    const examDate = profile.target_exam_date;
    const daysUntilExam = daysUntilExamDate(examDate, new Date());
    const examPassedPrompt = daysUntilExam != null && daysUntilExam < 0;
    const showDatePrompt = daysUntilExam == null && !examPassedPrompt;
    const totalLos = course === "pfq" ? 10 : PMQ_SECTION_COUNT;

    const sealedCount = await timed("dashboard.fast.sealedCount", async () => {
      if (course === "pfq") {
        const sectionIds = Array.from({ length: 10 }, (_, i) =>
          pfqSectionId(i + 1),
        );
        const { data, error } = await supabase
          .from("section_progress")
          .select("section_id, completed_at")
          .eq("user_id", user.id)
          .in("section_id", sectionIds)
          .not("completed_at", "is", null);
        if (error) {
          console.error("dashboard fast pfq sealed failed:", error.message);
          return 0;
        }
        return (data ?? []).length;
      }
      const ids = await getCompletedSectionIds(
        supabase,
        user.id,
        PMQ_COURSE_ID,
      );
      return ids.length;
    });

    return {
      course,
      courses: shell.courses,
      activeSlug: shell.activeSlug,
      profile,
      examDate,
      daysUntilExam,
      sealedCount,
      totalLos,
      examPassedPrompt,
      showDatePrompt,
    };
  });
}

export async function loadV4DashboardSlow(
  supabase: SupabaseClient,
  user: User,
): Promise<V4DashboardSlowModel> {
  return timed("dashboard.slow.total", async () => {
    const [shell, profile, study] = await timed(
      "dashboard.slow.shell+profile",
      () =>
        Promise.all([
          loadV4ShellData(supabase, user),
          getUserProfile(supabase, user),
          loadStudySettings(supabase, user.id),
        ]),
    );

    const today = new Date();
    const course = courseKind(shell.activeSlug);

    if (course === "pfq") {
      const [tier, card, scores, stats, retriesDueCount, showHomeScreenPrompt, retrySignals] =
        await timed("dashboard.slow.pfq.parallel", () =>
          Promise.all([
            getPfqTier(supabase, user.id),
            getPfqDashboardCardState(user.id),
            getPfqObjectiveQuizScores(supabase, user.id),
            getUserCourseStats(supabase, user.id, PFQ_COURSE_ID),
            countDueRetries(supabase, user.id, "pfq"),
            loadHomeScreenPromptEligible(supabase, user.id),
            readRetrySignals({
              supabase,
              userId: user.id,
              course: "pfq",
              courseId: PFQ_COURSE_ID,
              now: today,
              examDate: profile.target_exam_date,
            }),
          ]),
        );

      const stageReachedByLo: Record<number, number> = {};
      for (let n = 1; n <= 10; n += 1) {
        stageReachedByLo[n] =
          card.stageReachedBySectionId[pfqSectionId(n)] ?? 0;
      }

      const planOrder = PFQ_OBJECTIVES.map((o) => o.objective);
      const plan = buildSlyPlan({
        course: "pfq",
        tier,
        today,
        examDate: profile.target_exam_date,
        dailyGoalMinutes: study.dailyGoalMinutes,
        studyDays: study.studyDays,
        totalLos: 10,
        sealedLoNumbers: card.completedObjectives,
        stageReachedByLo,
        quizScores: scores,
        planOrder,
        retriesDueCount,
        retriesEnabled: SLY_PLAN_RETRIES_ENABLED,
        leadOffer: leadOfferFromSignals("pfq", retrySignals, today),
        pacingLoNumber: pacingLoFromSignals(
          retrySignals,
          planOrder,
          card.completedObjectives,
        ),
        loHref: (n, s) => v4LoHref("pfq", n, s),
        practiceHref: "/dashboard/practice",
        mockHref: v4MockHref("pfq"),
        commandWordsHref: v4CommandWordsHref("pfq"),
        pricingHref: v4PricingHref("pfq"),
      });

      const next = card.nextObjective;
      const continueFallback: V4ContinueState =
        next != null
          ? {
              loNumber: next,
              href: v4LoHref(
                "pfq",
                next,
                Math.min(
                  card.stageReachedBySectionId[pfqSectionId(next)] ?? 0,
                  4,
                ),
              ),
              label: v4ContinueLabel(
                "pfq",
                next,
                Math.min(
                  card.stageReachedBySectionId[pfqSectionId(next)] ?? 0,
                  4,
                ),
              ),
            }
          : {
              loNumber: null,
              href: v4MockHref("pfq"),
              label: "Open a mock exam",
            };
      const continueStudy = continueForPlan(
        "pfq",
        plan,
        planOrder,
        card.completedObjectives,
        stageReachedByLo,
        continueFallback,
      );

      return {
        course,
        tier,
        plan,
        week: buildWeekStrip({
          lastActivityDate: stats.last_activity_date,
          currentStreak: stats.current_streak,
          today,
          studyDays: study.studyDays,
        }),
        continueStudy,
        showHomeScreenPrompt,
      };
    }

    const [
      sections,
      completedIds,
      stageMap,
      scores,
      stats,
      tier,
      retriesDueCount,
      showHomeScreenPrompt,
      retrySignals,
    ] = await timed("dashboard.slow.pmq.parallel", () =>
      Promise.all([
        getPmqSections(supabase),
        getCompletedSectionIds(supabase, user.id),
        getLoStageReachedMap(supabase, user.id),
        getPmqLoQuizScores(supabase, user.id),
        getUserCourseStats(supabase, user.id),
        getPmqTier(supabase, user.id),
        countDueRetries(supabase, user.id, "pmq"),
        loadHomeScreenPromptEligible(supabase, user.id),
        readRetrySignals({
          supabase,
          userId: user.id,
          course: "pmq",
          courseId: PMQ_COURSE_ID,
          now: today,
          examDate: profile.target_exam_date,
        }),
      ]),
    );

    const sealedLoNumbers = sections
      .filter((s) => completedIds.includes(s.id))
      .map((s) => s.order_index);

    const stageReachedByLo: Record<number, number> = {};
    for (const section of sections) {
      stageReachedByLo[section.order_index] = stageMap[section.id] ?? 0;
    }

    const planOrder = Object.values(PMQ_DAY_LOS).flat();
    const plan = buildSlyPlan({
      course: "pmq",
      tier,
      today,
      examDate: profile.target_exam_date,
      dailyGoalMinutes: study.dailyGoalMinutes,
      studyDays: study.studyDays,
      totalLos: PMQ_SECTION_COUNT,
      sealedLoNumbers,
      stageReachedByLo,
      quizScores: scores,
      planOrder: [...planOrder],
      retriesDueCount,
      retriesEnabled: SLY_PLAN_RETRIES_ENABLED,
      leadOffer: leadOfferFromSignals("pmq", retrySignals, today),
      pacingLoNumber: pacingLoFromSignals(retrySignals, [...planOrder], sealedLoNumbers),
      loHref: (n, s) => v4LoHref("pmq", n, s),
      practiceHref: "/dashboard/practice",
      mockHref: v4MockHref("pmq"),
      commandWordsHref: v4CommandWordsHref("pmq"),
      pricingHref: v4PricingHref("pmq"),
    });

    const nextSection = sections
      .slice()
      .sort((a, b) => a.order_index - b.order_index)
      .find((s) => !completedIds.includes(s.id));

    const continueFallback: V4ContinueState = nextSection
      ? {
          loNumber: nextSection.order_index,
          href: v4LoHref(
            "pmq",
            nextSection.order_index,
            Math.min(stageMap[nextSection.id] ?? 0, LO_STAGE_COUNT - 1),
          ),
          label: v4ContinueLabel(
            "pmq",
            nextSection.order_index,
            Math.min(stageMap[nextSection.id] ?? 0, LO_STAGE_COUNT - 1),
          ),
        }
      : {
          loNumber: null,
          href: v4MockHref("pmq"),
          label: "Open a mock exam",
        };
    const continueStudy = continueForPlan(
      "pmq",
      plan,
      [...planOrder],
      sealedLoNumbers,
      stageReachedByLo,
      continueFallback,
    );

    return {
      course,
      tier,
      plan,
      week: buildWeekStrip({
        lastActivityDate: stats.last_activity_date,
        currentStreak: stats.current_streak,
        today,
        studyDays: study.studyDays,
      }),
      continueStudy,
      showHomeScreenPrompt,
    };
  });
}

/** Full model for callers that still want one shot (not the streaming route). */
export async function loadV4Dashboard(
  supabase: SupabaseClient,
  user: User,
): Promise<V4DashboardModel> {
  const [fast, slow, shell] = await Promise.all([
    loadV4DashboardFast(supabase, user),
    loadV4DashboardSlow(supabase, user),
    loadV4ShellData(supabase, user),
  ]);
  const courseTitle =
    shell.courses.find((c) => c.slug === shell.activeSlug)?.title ??
    (fast.course === "pfq" ? "PFQ in 2 Days" : "PMQ in 5 Days");
  return {
    ...fast,
    ...slow,
    courseTitle,
    email: user.email ?? "",
  };
}

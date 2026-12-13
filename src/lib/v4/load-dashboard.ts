import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getPmqSections, getLoStageReachedMap, getCompletedSectionIds, getUserCourseStats, getPmqTier } from "@/lib/pmq/queries";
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
import {
  countDueRetries,
  syncMistakesDeck,
} from "@/lib/v4/mistakes-deck-sync";

export type V4ContinueState = {
  href: string;
  label: string;
  loNumber: number | null;
} | null;

export type V4DashboardModel = {
  course: SlyPlanCourse;
  courseTitle: string;
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  tier: SlyPlanTier;
  profile: UserProfile;
  email: string;
  examDate: string | null;
  plan: SlyPlanResult;
  week: WeekStripDay[];
  continueStudy: V4ContinueState;
};

function courseKind(slug: string | null): SlyPlanCourse {
  return slug === PFQ_SLUG ? "pfq" : "pmq";
}

export async function loadV4Dashboard(
  supabase: SupabaseClient,
  user: User,
): Promise<V4DashboardModel> {
  const [shell, profile] = await Promise.all([
    loadV4ShellData(supabase, user),
    getUserProfile(supabase, user),
  ]);

  const course = courseKind(shell.activeSlug);
  const courseTitle =
    shell.courses.find((c) => c.slug === shell.activeSlug)?.title ??
    (course === "pfq" ? "PFQ in 2 Days" : "PMQ in 5 Days");

  if (course === "pfq") {
    const [tier, card, scores, stats, retriesDueCount] = await Promise.all([
      getPfqTier(supabase, user.id),
      getPfqDashboardCardState(user.id),
      getPfqObjectiveQuizScores(supabase, user.id),
      getUserCourseStats(supabase, user.id, PFQ_COURSE_ID),
      (async () => {
        const t = await getPfqTier(supabase, user.id);
        await syncMistakesDeck({
          supabase,
          userId: user.id,
          course: "pfq",
          courseId: PFQ_COURSE_ID,
          tier: t,
        });
        return countDueRetries(supabase, user.id, "pfq");
      })(),
    ]);

    const stageReachedByLo: Record<number, number> = {};
    for (let n = 1; n <= 10; n += 1) {
      stageReachedByLo[n] = card.stageReachedBySectionId[pfqSectionId(n)] ?? 0;
    }

    const planOrder = PFQ_OBJECTIVES.map((o) => o.objective);
    const plan = buildSlyPlan({
      course: "pfq",
      tier,
      today: new Date(),
      examDate: profile.target_exam_date,
      totalLos: 10,
      sealedLoNumbers: card.completedObjectives,
      stageReachedByLo,
      quizScores: scores,
      planOrder,
      retriesDueCount,
      retriesEnabled: SLY_PLAN_RETRIES_ENABLED,
      loHref: (n, s) => v4LoHref("pfq", n, s),
      practiceHref: "/dashboard/practice",
      mockHref: v4MockHref("pfq"),
      commandWordsHref: v4CommandWordsHref("pfq"),
      pricingHref: v4PricingHref("pfq"),
    });

    const next = card.nextObjective;
    const continueStudy: V4ContinueState =
      next != null
        ? {
            loNumber: next,
            href: v4LoHref("pfq", next, Math.min(card.stageReachedBySectionId[pfqSectionId(next)] ?? 0, 4)),
            label: v4ContinueLabel(
              "pfq",
              next,
              Math.min(card.stageReachedBySectionId[pfqSectionId(next)] ?? 0, 4),
            ),
          }
        : {
            loNumber: null,
            href: v4MockHref("pfq"),
            label: "Open a mock exam",
          };

    return {
      course,
      courseTitle,
      courses: shell.courses,
      activeSlug: shell.activeSlug,
      tier,
      profile,
      email: user.email ?? "",
      examDate: profile.target_exam_date,
      plan,
      week: buildWeekStrip({
        lastActivityDate: stats.last_activity_date,
        currentStreak: stats.current_streak,
      }),
      continueStudy,
    };
  }

  const [sections, completedIds, stageMap, scores, stats, tier, retriesDueCount] =
    await Promise.all([
      getPmqSections(supabase),
      getCompletedSectionIds(supabase, user.id),
      getLoStageReachedMap(supabase, user.id),
      getPmqLoQuizScores(supabase, user.id),
      getUserCourseStats(supabase, user.id),
      getPmqTier(supabase, user.id),
      (async () => {
        const t = await getPmqTier(supabase, user.id);
        await syncMistakesDeck({
          supabase,
          userId: user.id,
          course: "pmq",
          courseId: PMQ_COURSE_ID,
          tier: t,
        });
        return countDueRetries(supabase, user.id, "pmq");
      })(),
    ]);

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
    today: new Date(),
    examDate: profile.target_exam_date,
    totalLos: PMQ_SECTION_COUNT,
    sealedLoNumbers,
    stageReachedByLo,
    quizScores: scores,
    planOrder: [...planOrder],
    retriesDueCount,
    retriesEnabled: SLY_PLAN_RETRIES_ENABLED,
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

  const continueStudy: V4ContinueState = nextSection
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

  return {
    course,
    courseTitle,
    courses: shell.courses,
    activeSlug: shell.activeSlug,
    tier,
    profile,
    email: user.email ?? "",
    examDate: profile.target_exam_date,
    plan,
    week: buildWeekStrip({
      lastActivityDate: stats.last_activity_date,
      currentStreak: stats.current_streak,
    }),
    continueStudy,
  };
}

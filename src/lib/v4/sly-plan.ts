/**
 * Sly Plan (LIC-219): rules only, no model call.
 *
 * Recomputed on each visit from progress, quiz scores, exam date and tier.
 * Rule 1 (retries due) is on once the Mistakes deck ships (LIC-222).
 * Exam week (LIC-242): last 7 days switch the plan to mocks, retries and
 * command words. No new LO suggestions. No model call.
 */

import { slyPacingMode, slyPacingNote, type SlyPacingMode } from "@/lib/sly/retry-pacing";
import { daysUntilExamDate } from "@/lib/v4/flags";
import {
  resolveDailyGoal,
  resolveStudyDays,
  V4_DEFAULT_DAILY_GOAL_MINUTES,
} from "@/lib/v4/study-settings";

export const SLY_PLAN_RETRIES_ENABLED = true;
export const V4_DAILY_GOAL_MINUTES = V4_DEFAULT_DAILY_GOAL_MINUTES;
export const V4_DEFAULT_PACE_DAYS = 28;
export const V4_NEEDS_WORK_MAX_RATIO = 0.55;
export const V4_EXAM_WEEK_DAYS = 7;
export const V4_LO_MINUTES = 10;
export const V4_RETRY_MINUTES = 8;
export const V4_MOCK_MINUTES = 20;
export const V4_COMMAND_WORDS_MINUTES = 8;

export type SlyPlanTier = "starter" | "pro" | "ai_pro";
export type SlyPlanCourse = "pmq" | "pfq";

export type SlyPlanRule =
  | "retries_due"
  | "weakest_lo"
  | "next_on_pace"
  | "start_day_1"
  | "mock"
  | "command_words"
  | "unlock";

export type SlyPlanState =
  | "new_learner"
  | "no_exam_date"
  | "behind_pace"
  | "on_pace"
  | "all_sealed"
  | "exam_week"
  | "exam_passed";

export type LoQuizScore = {
  loNumber: number;
  correct: number;
  total: number;
};

export type SlyPlanItem = {
  rule: SlyPlanRule;
  title: string;
  minutes: number;
  href: string;
  loNumber: number | null;
  blurred?: boolean;
};

export type SlyPlanInput = {
  course: SlyPlanCourse;
  tier: SlyPlanTier;
  today: Date;
  examDate: string | null;
  totalLos: number;
  sealedLoNumbers: number[];
  /** Pathway stages reached (0 to 5), keyed by LO / objective number. */
  stageReachedByLo: Record<number, number>;
  quizScores: LoQuizScore[];
  planOrder: number[];
  retriesDueCount: number;
  loHref: (loNumber: number, stageIndex: number) => string;
  practiceHref: string;
  mockHref: string;
  commandWordsHref: string;
  pricingHref: string;
  retriesEnabled?: boolean;
  /**
   * Specific due-item sentence. Replaces the generic "N retries due" row
   * and is offered first. LIC-248.
   */
  leadOffer?: SlyPlanItem | null;
  /**
   * When set, this LO is the weak-spot row instead of the lowest quiz ratio.
   * Omit to keep the quiz-ratio pick.
   */
  pacingLoNumber?: number | null;
  /** 10, 20 or 40. Omit for the default 20. */
  dailyGoalMinutes?: number;
  /**
   * Date.getDay() values, 0 Sunday through 6 Saturday.
   * Omit for all seven days. An empty array means every day is a rest day.
   */
  studyDays?: number[];
};

export type SlyPlanResult = {
  state: SlyPlanState;
  daysUntilExam: number | null;
  paceDays: number;
  sealedCount: number;
  needWorkCount: number;
  losBehind: number;
  items: SlyPlanItem[];
  showExamDatePrompt: boolean;
  examPassedPrompt: boolean;
  /** Today is not one of the learner's study days. */
  restDay: boolean;
  dailyGoalMinutes: number;
  /** Far, middle, or exam week. No exam date is middle. LIC-248. */
  pacingMode: SlyPacingMode;
  pacingNote: string;
};

export function nextStageIndex(reachedCount: number): number {
  const n = Math.max(0, Math.floor(reachedCount));
  if (n >= 5) return 4;
  return n;
}

export function loNeedsWork(score: LoQuizScore): boolean {
  if (score.total <= 0) return false;
  return score.correct / score.total < V4_NEEDS_WORK_MAX_RATIO;
}

/** Last 7 days including exam day. 8 days or more is off. No date is off. */
export function isExamWeekDays(daysUntilExam: number | null): boolean {
  return (
    daysUntilExam != null &&
    daysUntilExam >= 0 &&
    daysUntilExam <= V4_EXAM_WEEK_DAYS
  );
}

/**
 * Dashboard sentence for the switch (LIC-242). The learner can still open
 * every LO from Course; the plan just stops suggesting new ones.
 */
export function examWeekDashboardCopy(course: SlyPlanCourse): string {
  const unit = course === "pfq" ? "objective" : "LO";
  return `Exam week. Your plan is mocks, retries and command words. You can still open any ${unit} from Course.`;
}

export function examWeekPlanNote(course: SlyPlanCourse): string {
  const unit = course === "pfq" ? "objectives" : "LOs";
  return `Mocks, retries and command words. No new ${unit}.`;
}

/**
 * During exam week, Continue only resumes an LO already started.
 * An unstarted LO is a new-LO suggestion, so it stays off the dashboard.
 */
export function continueLoDuringExamWeek(
  planOrder: number[],
  sealedLoNumbers: number[],
  stageReachedByLo: Record<number, number>,
): number | null {
  const sealed = new Set(sealedLoNumbers);
  for (const n of planOrder) {
    if (sealed.has(n)) continue;
    if ((stageReachedByLo[n] ?? 0) > 0) return n;
  }
  return null;
}

/**
 * PMQ paper 1 is included for Starter. PFQ mocks are not.
 * This only chooses the plan link. It does not change who can start a paper.
 */
function starterMockIsLocked(course: SlyPlanCourse): boolean {
  return course === "pfq";
}

function weakestLo(
  scores: LoQuizScore[],
  excludeSealed?: Set<number>,
): LoQuizScore | null {
  const ranked = scores
    .filter((s) => s.total > 0)
    .filter((s) => !excludeSealed || !excludeSealed.has(s.loNumber))
    .slice()
    .sort((a, b) => {
      const ra = a.correct / a.total;
      const rb = b.correct / b.total;
      if (ra !== rb) return ra - rb;
      return a.loNumber - b.loNumber;
    });
  return ranked[0] ?? null;
}

function hasStartedAnything(input: SlyPlanInput): boolean {
  if (input.sealedLoNumbers.length > 0) return true;
  return Object.values(input.stageReachedByLo).some((n) => n > 0);
}

function loLabel(course: SlyPlanCourse, n: number): string {
  return course === "pfq" ? `Objective ${n}` : `LO ${n}`;
}

function packItems(items: SlyPlanItem[], cap: number): SlyPlanItem[] {
  const out: SlyPlanItem[] = [];
  let used = 0;
  for (const item of items) {
    if (item.blurred) {
      out.push(item);
      continue;
    }
    if (used >= cap) break;
    out.push(item);
    used += item.minutes;
  }
  return out;
}

/**
 * 10 and 20 use the original priority list, so a saved default of 20 matches
 * the plan learners already see. 40 fills the rest of the budget with further
 * unsealed learning outcomes.
 */
function packForGoal(
  priority: SlyPlanItem[],
  extras: SlyPlanItem[],
  cap: number,
): SlyPlanItem[] {
  const packed = packItems(priority, cap);
  if (cap <= V4_DAILY_GOAL_MINUTES) return packed;

  const out = [...packed];
  const seen = new Set<string>();
  let used = 0;
  for (const item of packed) {
    seen.add(`${item.rule}:${item.loNumber ?? item.href}`);
    if (!item.blurred) used += item.minutes;
  }
  for (const item of extras) {
    const key = `${item.rule}:${item.loNumber ?? item.href}`;
    if (seen.has(key) || item.blurred) continue;
    if (used + item.minutes > cap) break;
    out.push(item);
    used += item.minutes;
    seen.add(key);
  }
  return out;
}

/**
 * Build today's Sly Plan. Pure: same inputs always produce the same result.
 */
export function buildSlyPlan(input: SlyPlanInput): SlyPlanResult {
  const dailyGoalMinutes = resolveDailyGoal(input.dailyGoalMinutes);
  const studyDays = resolveStudyDays(input.studyDays);
  const restDay = !studyDays.includes(input.today.getDay());
  const retriesOn = input.retriesEnabled ?? SLY_PLAN_RETRIES_ENABLED;
  const sealed = new Set(input.sealedLoNumbers);
  const sealedCount = sealed.size;
  const unsealedCount = Math.max(0, input.totalLos - sealedCount);
  const daysUntilExam = daysUntilExamDate(input.examDate, input.today);
  const needWorkCount = input.quizScores.filter(loNeedsWork).length;
  const examPassed = daysUntilExam != null && daysUntilExam < 0;
  const examWeek = isExamWeekDays(daysUntilExam);
  const allSealed = sealedCount >= input.totalLos && input.totalLos > 0;
  const newLearner = !hasStartedAnything(input);
  const paceDays =
    daysUntilExam != null && daysUntilExam >= 0
      ? Math.max(daysUntilExam, 1)
      : V4_DEFAULT_PACE_DAYS;
  const losBehind = Math.max(0, unsealedCount - paceDays);
  const behind = !allSealed && !examPassed && losBehind > 0;

  let state: SlyPlanState;
  if (examPassed) state = "exam_passed";
  else if (examWeek) state = "exam_week";
  else if (newLearner) state = "new_learner";
  else if (allSealed) state = "all_sealed";
  else if (daysUntilExam == null) state = "no_exam_date";
  else if (behind) state = "behind_pace";
  else state = "on_pace";

  const showExamDatePrompt = daysUntilExam == null && !examPassed;
  const examPassedPrompt = examPassed;
  const pacingMode = slyPacingMode(daysUntilExam);
  const pacingNote = slyPacingNote(pacingMode, input.course);

  if (examPassed) {
    return {
      state,
      daysUntilExam,
      paceDays,
      sealedCount,
      needWorkCount,
      losBehind: 0,
      items: [],
      showExamDatePrompt: false,
      examPassedPrompt,
      restDay: false,
      dailyGoalMinutes,
      pacingMode,
      pacingNote,
    };
  }

  if (restDay) {
    return {
      state,
      daysUntilExam,
      paceDays,
      sealedCount,
      needWorkCount,
      losBehind,
      items: [],
      showExamDatePrompt,
      examPassedPrompt: false,
      restDay: true,
      dailyGoalMinutes,
      pacingMode,
      pacingNote,
    };
  }

  const nextUnsealed =
    input.planOrder.find((n) => !sealed.has(n)) ?? input.planOrder[0] ?? 1;

  const weakest = weakestLo(input.quizScores);
  const overdueUnfinished = input.planOrder.find((n) => {
    if (sealed.has(n)) return false;
    return n < nextUnsealed && (input.stageReachedByLo[n] ?? 0) < 5;
  });

  let weakestTarget = overdueUnfinished
    ? overdueUnfinished
    : weakest && loNeedsWork(weakest)
      ? weakest.loNumber
      : weakest?.loNumber ?? null;
  if (typeof input.pacingLoNumber === "number") {
    weakestTarget = input.pacingLoNumber;
  }

  const retriesItem: SlyPlanItem | null =
    retriesOn && input.retriesDueCount > 0
      ? {
          rule: "retries_due",
          title:
            input.retriesDueCount === 1
              ? "1 retry due"
              : `${input.retriesDueCount} retries due`,
          minutes: V4_RETRY_MINUTES,
          href: input.practiceHref,
          loNumber: null,
        }
      : null;
  const retryRow = input.leadOffer ?? retriesItem;

  const startItem: SlyPlanItem = {
    rule: "start_day_1",
    title: `Start Day 1: ${loLabel(input.course, input.planOrder[0] ?? 1)}`,
    minutes: V4_LO_MINUTES,
    href: input.loHref(input.planOrder[0] ?? 1, 0),
    loNumber: input.planOrder[0] ?? 1,
  };

  const weakestItem: SlyPlanItem | null =
    weakestTarget != null
      ? {
          rule: "weakest_lo",
          title: `Work on ${loLabel(input.course, weakestTarget)}`,
          minutes: V4_LO_MINUTES,
          href: input.loHref(
            weakestTarget,
            nextStageIndex(input.stageReachedByLo[weakestTarget] ?? 0),
          ),
          loNumber: weakestTarget,
        }
      : null;

  const paceItem: SlyPlanItem = {
    rule: "next_on_pace",
    title: `Next: ${loLabel(input.course, nextUnsealed)}`,
    minutes: V4_LO_MINUTES,
    href: input.loHref(
      nextUnsealed,
      nextStageIndex(input.stageReachedByLo[nextUnsealed] ?? 0),
    ),
    loNumber: nextUnsealed,
  };

  const mockItem: SlyPlanItem = {
    rule: "mock",
    title: "Sit a mock exam",
    minutes: V4_MOCK_MINUTES,
    href: input.mockHref,
    loNumber: null,
  };

  const commandItem: SlyPlanItem = {
    rule: "command_words",
    title: "Revise command words",
    minutes: V4_COMMAND_WORDS_MINUTES,
    href: input.commandWordsHref,
    loNumber: null,
  };

  const unlockItem: SlyPlanItem = {
    rule: "unlock",
    title: "Unlock your full plan",
    minutes: 0,
    href: input.pricingHref,
    loNumber: null,
  };

  if (input.tier === "starter") {
    if (examWeek) {
      const items: SlyPlanItem[] = [];
      if (retryRow) items.push(retryRow);
      if (starterMockIsLocked(input.course)) {
        items.push({
          ...mockItem,
          href: input.pricingHref,
          blurred: true,
        });
      } else {
        items.push(mockItem);
      }
      items.push(commandItem, unlockItem);
      return {
        state,
        daysUntilExam,
        paceDays,
        sealedCount,
        needWorkCount,
        losBehind,
        items,
        showExamDatePrompt,
        examPassedPrompt,
        restDay: false,
        dailyGoalMinutes,
        pacingMode,
        pacingNote,
      };
    }

    const real =
      weakestItem ??
      (newLearner ? startItem : paceItem);
    const items: SlyPlanItem[] = [
      ...(retryRow ? [retryRow] : []),
      real,
      {
        rule: "next_on_pace",
        title: "Next on your plan",
        minutes: V4_LO_MINUTES,
        href: input.pricingHref,
        loNumber: null,
        blurred: true,
      },
      {
        rule: "mock",
        title: "Sit a mock exam",
        minutes: V4_MOCK_MINUTES,
        href: input.pricingHref,
        loNumber: null,
        blurred: true,
      },
      unlockItem,
    ];
    return {
      state,
      daysUntilExam,
      paceDays,
      sealedCount,
      needWorkCount,
      losBehind,
      items,
      showExamDatePrompt,
      examPassedPrompt,
      restDay: false,
      dailyGoalMinutes,
      pacingMode,
      pacingNote,
    };
  }

  const candidates: SlyPlanItem[] = [];

  if (examWeek) {
    if (retryRow) candidates.push(retryRow);
    candidates.push(mockItem, commandItem);
  } else if (newLearner) {
    if (retryRow) candidates.push(retryRow);
    candidates.push(startItem);
  } else if (allSealed) {
    if (retryRow) candidates.push(retryRow);
    if (weakestItem) candidates.push(weakestItem);
    candidates.push(mockItem);
  } else {
    if (retryRow) candidates.push(retryRow);
    if (weakestItem) candidates.push(weakestItem);
    if (paceItem.loNumber !== weakestItem?.loNumber) {
      candidates.push(paceItem);
    }
  }

  const unique: SlyPlanItem[] = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    const key = `${item.rule}:${item.loNumber ?? item.href}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  const includedLos = new Set(
    unique
      .map((item) => item.loNumber)
      .filter((n): n is number => n != null),
  );
  const extras: SlyPlanItem[] = [];
  for (const n of input.planOrder) {
    if (sealed.has(n) || includedLos.has(n)) continue;
    extras.push({
      rule: "next_on_pace",
      title: `Next: ${loLabel(input.course, n)}`,
      minutes: V4_LO_MINUTES,
      href: input.loHref(
        n,
        nextStageIndex(input.stageReachedByLo[n] ?? 0),
      ),
      loNumber: n,
    });
  }

  return {
    state,
    daysUntilExam,
    paceDays,
    sealedCount,
    needWorkCount,
    losBehind,
    items:
      examWeek || allSealed
        ? unique
        : packForGoal(unique, extras, dailyGoalMinutes),
    showExamDatePrompt,
    examPassedPrompt,
    restDay: false,
    dailyGoalMinutes,
    pacingMode,
    pacingNote,
  };
}

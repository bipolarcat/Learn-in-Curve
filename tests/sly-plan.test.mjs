import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSlyPlan,
  continueLoDuringExamWeek,
  examWeekDashboardCopy,
  examWeekPlanNote,
  isExamWeekDays,
  nextStageIndex,
  loNeedsWork,
  V4_DAILY_GOAL_MINUTES,
} from "../src/lib/v4/sly-plan.ts";
import { buildWeekStrip } from "../src/lib/v4/week-strip.ts";
import {
  maskToStudyDays,
  studyDaysToMask,
} from "../src/lib/v4/study-settings.ts";

const TODAY = new Date("2026-12-13T12:00:00");

function base(overrides = {}) {
  return {
    course: "pmq",
    tier: "pro",
    today: TODAY,
    examDate: "2027-01-10",
    totalLos: 24,
    sealedLoNumbers: [],
    stageReachedByLo: {},
    quizScores: [],
    planOrder: Array.from({ length: 24 }, (_, i) => i + 1),
    retriesDueCount: 0,
    loHref: (n, stage) => `/lo/${n}?stage=${stage}`,
    practiceHref: "/dashboard/practice",
    mockHref: "/mock",
    commandWordsHref: "/guide",
    pricingHref: "/pricing",
    retriesEnabled: false,
    ...overrides,
  };
}

test("nextStageIndex maps reached count to the next stage", () => {
  assert.equal(nextStageIndex(0), 0);
  assert.equal(nextStageIndex(2), 2);
  assert.equal(nextStageIndex(5), 4);
});

test("loNeedsWork uses the 55 percent threshold", () => {
  assert.equal(loNeedsWork({ loNumber: 1, correct: 5, total: 10 }), true);
  assert.equal(loNeedsWork({ loNumber: 1, correct: 6, total: 10 }), false);
  assert.equal(loNeedsWork({ loNumber: 1, correct: 0, total: 0 }), false);
});

test("new learner: Start Day 1 LO 1 and exam date prompt", () => {
  const plan = buildSlyPlan(base({ examDate: null }));
  assert.equal(plan.state, "new_learner");
  assert.equal(plan.showExamDatePrompt, true);
  assert.equal(plan.restDay, false);
  assert.equal(plan.dailyGoalMinutes, 20);
  assert.equal(plan.items.length, 1);
  assert.equal(plan.items[0].rule, "start_day_1");
  assert.equal(plan.items[0].loNumber, 1);
  assert.equal(plan.items[0].href, "/lo/1?stage=0");
});

test("no exam date uses a 4-week pace window", () => {
  const plan = buildSlyPlan(
    base({
      examDate: null,
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5 },
    }),
  );
  assert.equal(plan.state, "no_exam_date");
  assert.equal(plan.paceDays, 28);
  assert.equal(plan.showExamDatePrompt, true);
});

test("behind pace reports LOs behind and still offers next on pace", () => {
  const plan = buildSlyPlan(
    base({
      examDate: "2026-12-31",
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5 },
    }),
  );
  assert.equal(plan.state, "behind_pace");
  assert.ok(plan.losBehind >= 2);
  assert.equal(plan.items.some((i) => i.rule === "next_on_pace"), true);
});

test("all LOs sealed: mocks and weak LOs, no new LO", () => {
  const sealed = Array.from({ length: 24 }, (_, i) => i + 1);
  const plan = buildSlyPlan(
    base({
      sealedLoNumbers: sealed,
      stageReachedByLo: Object.fromEntries(sealed.map((n) => [n, 5])),
      quizScores: [{ loNumber: 9, correct: 1, total: 10 }],
    }),
  );
  assert.equal(plan.state, "all_sealed");
  assert.equal(plan.items.some((i) => i.rule === "mock"), true);
  assert.equal(plan.items.some((i) => i.rule === "weakest_lo"), true);
  assert.equal(plan.items.some((i) => i.rule === "start_day_1"), false);
});

test("exam week: mocks and command words, no new LOs", () => {
  const plan = buildSlyPlan(
    base({
      examDate: "2026-12-16",
      sealedLoNumbers: [1, 2, 3],
      stageReachedByLo: { 1: 5, 2: 5, 3: 5 },
      quizScores: [{ loNumber: 2, correct: 1, total: 10 }],
    }),
  );
  assert.equal(plan.state, "exam_week");
  assert.equal(plan.items.some((i) => i.rule === "mock"), true);
  assert.equal(plan.items.some((i) => i.rule === "command_words"), true);
  assert.equal(plan.items.some((i) => i.rule === "next_on_pace"), false);
  assert.equal(plan.items.some((i) => i.rule === "start_day_1"), false);
  assert.equal(plan.items.some((i) => i.rule === "weakest_lo"), false);
  assert.equal(plan.items.some((i) => i.loNumber != null), false);
});

test("exam week is on at 7 days and off at 8, including exam day", () => {
  const week = buildSlyPlan(
    base({
      examDate: "2026-12-20",
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5 },
    }),
  );
  assert.equal(week.daysUntilExam, 7);
  assert.equal(isExamWeekDays(7), true);
  assert.equal(week.state, "exam_week");

  const day = buildSlyPlan(
    base({
      examDate: "2026-12-13",
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5 },
    }),
  );
  assert.equal(day.daysUntilExam, 0);
  assert.equal(day.state, "exam_week");

  const later = buildSlyPlan(
    base({
      examDate: "2026-12-21",
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5 },
    }),
  );
  assert.equal(later.daysUntilExam, 8);
  assert.equal(isExamWeekDays(8), false);
  assert.notEqual(later.state, "exam_week");
  assert.equal(later.items.some((i) => i.rule === "next_on_pace"), true);
});

test("exam week beats a new learner and still suggests no new LO", () => {
  const plan = buildSlyPlan(
    base({
      examDate: "2026-12-18",
      sealedLoNumbers: [],
      stageReachedByLo: {},
    }),
  );
  assert.equal(plan.state, "exam_week");
  assert.equal(plan.items.some((i) => i.rule === "start_day_1"), false);
  assert.equal(plan.items.some((i) => i.loNumber != null), false);
  assert.equal(plan.items.some((i) => i.rule === "mock"), true);
  assert.equal(plan.items.some((i) => i.rule === "command_words"), true);
});

test("exam week includes due retries and still skips new LOs", () => {
  const plan = buildSlyPlan(
    base({
      examDate: "2026-12-16",
      retriesEnabled: true,
      retriesDueCount: 2,
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5, 4: 1 },
      quizScores: [{ loNumber: 4, correct: 1, total: 8 }],
    }),
  );
  assert.equal(plan.state, "exam_week");
  assert.equal(plan.items[0].rule, "retries_due");
  assert.equal(plan.items.some((i) => i.loNumber != null), false);
});

test("starter exam week: no new LO, PMQ mock stays open, PFQ mock stays locked", () => {
  const pmq = buildSlyPlan(
    base({
      tier: "starter",
      examDate: "2026-12-18",
      quizScores: [{ loNumber: 4, correct: 1, total: 8 }],
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5, 4: 2 },
    }),
  );
  assert.equal(pmq.state, "exam_week");
  assert.equal(pmq.items.some((i) => i.loNumber != null), false);
  assert.equal(pmq.items.some((i) => i.rule === "weakest_lo"), false);
  const mock = pmq.items.find((i) => i.rule === "mock");
  assert.ok(mock);
  assert.equal(mock.blurred, undefined);
  assert.equal(mock.href, "/mock");
  assert.equal(pmq.items.some((i) => i.rule === "command_words"), true);
  assert.equal(pmq.items.at(-1).rule, "unlock");

  const pfq = buildSlyPlan(
    base({
      tier: "starter",
      course: "pfq",
      examDate: "2026-12-18",
      totalLos: 10,
      planOrder: Array.from({ length: 10 }, (_, i) => i + 1),
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5 },
    }),
  );
  assert.equal(pfq.state, "exam_week");
  assert.equal(pfq.items.some((i) => i.loNumber != null), false);
  const locked = pfq.items.find((i) => i.rule === "mock");
  assert.ok(locked);
  assert.equal(locked.blurred, true);
  assert.equal(locked.href, "/pricing");
});

test("no exam date is unchanged by exam week", () => {
  assert.equal(isExamWeekDays(null), false);
  const plan = buildSlyPlan(base({ examDate: null, sealedLoNumbers: [1], stageReachedByLo: { 1: 5 } }));
  assert.equal(plan.state, "no_exam_date");
  assert.equal(plan.items.some((i) => i.rule === "command_words"), false);
});

test("exam week copy names the switch and keeps every LO open", () => {
  assert.match(examWeekDashboardCopy("pmq"), /Exam week/);
  assert.match(examWeekDashboardCopy("pmq"), /any LO from Course/);
  assert.match(examWeekDashboardCopy("pfq"), /any objective from Course/);
  assert.match(examWeekPlanNote("pmq"), /No new LOs/);
  assert.match(examWeekPlanNote("pfq"), /No new objectives/);
  for (const line of [
    examWeekDashboardCopy("pmq"),
    examWeekDashboardCopy("pfq"),
    examWeekPlanNote("pmq"),
    examWeekPlanNote("pfq"),
  ]) {
    assert.equal(line.includes("\u2014"), false);
    assert.equal(line.includes("\u2013"), false);
  }
});

test("exam week continue resumes a started LO and skips a new one", () => {
  assert.equal(
    continueLoDuringExamWeek([1, 2, 3], [1], { 1: 5, 2: 0, 3: 2 }),
    3,
  );
  assert.equal(continueLoDuringExamWeek([1, 2, 3], [], { 1: 0, 2: 0 }), null);
  assert.equal(continueLoDuringExamWeek([1, 2], [1], { 1: 5, 2: 1 }), 2);
});

test("exam date passed: prompt, no study items", () => {
  const plan = buildSlyPlan(base({ examDate: "2026-12-01" }));
  assert.equal(plan.state, "exam_passed");
  assert.equal(plan.examPassedPrompt, true);
  assert.deepEqual(plan.items, []);
});

test("retries rule is skipped until enabled", () => {
  const off = buildSlyPlan(
    base({
      retriesDueCount: 4,
      retriesEnabled: false,
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5 },
    }),
  );
  assert.equal(off.items.some((i) => i.rule === "retries_due"), false);

  const on = buildSlyPlan(
    base({
      retriesDueCount: 4,
      retriesEnabled: true,
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5 },
    }),
  );
  assert.equal(on.items[0].rule, "retries_due");
  assert.match(on.items[0].title, /4 retries due/);
});

test("starter: weakest LO plus blurred items and unlock, never a price", () => {
  const plan = buildSlyPlan(
    base({
      tier: "starter",
      quizScores: [{ loNumber: 4, correct: 1, total: 8 }],
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5, 4: 2 },
    }),
  );
  assert.equal(plan.items[0].rule, "weakest_lo");
  assert.equal(plan.items[0].loNumber, 4);
  assert.equal(plan.items.filter((i) => i.blurred).length, 2);
  assert.equal(plan.items.at(-1).rule, "unlock");
  assert.equal(plan.items.at(-1).href, "/pricing");
  for (const item of plan.items) {
    assert.equal(/£|\d+\.\d{2}/.test(item.title), false);
  }
});

test("daily goal caps paid-plan minutes at 20", () => {
  const plan = buildSlyPlan(
    base({
      retriesEnabled: true,
      retriesDueCount: 3,
      quizScores: [{ loNumber: 2, correct: 1, total: 10 }],
      sealedLoNumbers: [1],
      stageReachedByLo: { 1: 5, 2: 1 },
    }),
  );
  const minutes = plan.items.reduce((sum, i) => sum + i.minutes, 0);
  assert.ok(minutes <= V4_DAILY_GOAL_MINUTES);
});

test("weakest LO href uses the next unfinished stage", () => {
  const plan = buildSlyPlan(
    base({
      quizScores: [{ loNumber: 6, correct: 0, total: 4 }],
      sealedLoNumbers: [1, 2, 3, 4, 5],
      stageReachedByLo: { 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 3 },
    }),
  );
  const weak = plan.items.find((i) => i.rule === "weakest_lo");
  assert.ok(weak);
  assert.equal(weak.href, "/lo/6?stage=3");
});

test("week strip only marks consecutive streak days", () => {
  const days = buildWeekStrip({
    lastActivityDate: "2026-12-13",
    currentStreak: 3,
    today: TODAY,
  });
  assert.equal(days.length, 7);
  assert.equal(days.at(-1).isToday, true);
  assert.equal(days.at(-1).studied, true);
  assert.equal(days.at(-2).studied, true);
  assert.equal(days.at(-3).studied, true);
  assert.equal(days.at(-4).studied, false);
  assert.equal(days.some((day) => day.rest), false);
});

test("daily goal of 10 fits fewer tasks than 20", () => {
  const shared = {
    quizScores: [{ loNumber: 4, correct: 1, total: 10 }],
    sealedLoNumbers: [1],
    stageReachedByLo: { 1: 5, 4: 1 },
  };
  const small = buildSlyPlan(base({ ...shared, dailyGoalMinutes: 10 }));
  const normal = buildSlyPlan(base(shared));
  assert.ok(small.items.length < normal.items.length);
  assert.equal(small.dailyGoalMinutes, 10);
  assert.equal(normal.dailyGoalMinutes, 20);
  assert.equal(normal.restDay, false);
});

test("daily goal of 40 adds further learning outcomes the same day", () => {
  const shared = {
    sealedLoNumbers: [1],
    stageReachedByLo: { 1: 5 },
  };
  const normal = buildSlyPlan(base(shared));
  const large = buildSlyPlan(base({ ...shared, dailyGoalMinutes: 40 }));
  const minutes = (plan) => plan.items.reduce((sum, item) => sum + item.minutes, 0);
  assert.ok(minutes(large) > minutes(normal));
  assert.ok(minutes(large) <= 40);
  assert.equal(large.dailyGoalMinutes, 40);
});

test("a non-study day is a rest day with no study items", () => {
  const plan = buildSlyPlan(
    base({
      studyDays: [1, 2, 3, 4, 5],
      dailyGoalMinutes: 40,
    }),
  );
  assert.equal(plan.restDay, true);
  assert.deepEqual(plan.items, []);
  assert.notEqual(plan.state, "exam_passed");
});

test("week strip marks a scheduled day off as rest", () => {
  const days = buildWeekStrip({
    lastActivityDate: "2026-12-13",
    currentStreak: 1,
    today: TODAY,
    studyDays: [1, 2, 3, 4, 5],
  });
  const sunday = days.at(-1);
  assert.equal(sunday.isToday, true);
  assert.equal(sunday.studied, true);
  assert.equal(sunday.rest, false);
  const saturday = days.at(-2);
  assert.equal(saturday.studied, false);
  assert.equal(saturday.rest, true);
});

test("study day mask round trip", () => {
  assert.equal(studyDaysToMask([0, 1, 2, 3, 4, 5, 6]), 127);
  assert.deepEqual(maskToStudyDays(127), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(maskToStudyDays(0), []);
  assert.equal(studyDaysToMask([1, 2, 3, 4, 5]), 62);
});

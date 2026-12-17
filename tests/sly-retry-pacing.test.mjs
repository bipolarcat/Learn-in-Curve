import assert from "node:assert/strict";
import test from "node:test";
import { buildSlyCoachPrompt } from "../src/lib/sly/coach-prompt.ts";
import { buildContextPack } from "../src/lib/sly/context-pack.ts";
import {
  deckRetryOffer,
  formatRetryCoachSection,
  pickPacingLo,
  recallRetryOffer,
  slyPacingMode,
  slyPacingNote,
} from "../src/lib/sly/retry-pacing.ts";
import { scheduleAfterCorrect, scheduleAfterMiss } from "../src/lib/v4/mistakes-deck.ts";
import { buildSlyPlan } from "../src/lib/v4/sly-plan.ts";

const NOW = new Date("2026-12-17T15:00:00Z");
const TUESDAY = new Date("2026-12-15T10:00:00Z");
const YESTERDAY = new Date("2026-12-16T10:00:00Z");
const TODAY = new Date("2026-12-13T12:00:00");

function base(overrides = {}) {
  return {
    course: "pmq",
    tier: "pro",
    today: TODAY,
    examDate: "2027-01-10",
    totalLos: 24,
    sealedLoNumbers: [1],
    stageReachedByLo: { 1: 5 },
    quizScores: [{ loNumber: 3, correct: 1, total: 10 }],
    planOrder: Array.from({ length: 24 }, (_, i) => i + 1),
    retriesDueCount: 2,
    loHref: (n, stage) => `/lo/${n}?stage=${stage}`,
    practiceHref: "/dashboard/practice",
    mockHref: "/mock",
    commandWordsHref: "/guide",
    pricingHref: "/pricing",
    retriesEnabled: true,
    ...overrides,
  };
}

test("exam date picks one of three pacing modes", () => {
  assert.equal(slyPacingMode(null), "middle");
  assert.equal(slyPacingMode(22), "far");
  assert.equal(slyPacingMode(21), "middle");
  assert.equal(slyPacingMode(8), "middle");
  assert.equal(slyPacingMode(7), "exam_week");
  assert.equal(slyPacingMode(0), "exam_week");
  assert.equal(slyPacingMode(-3), "middle");
});

test("changing the exam date moves the plan between the three modes", () => {
  const far = buildSlyPlan(base({ examDate: "2027-01-04" }));
  const middle = buildSlyPlan(base({ examDate: "2026-12-25" }));
  const week = buildSlyPlan(base({ examDate: "2026-12-20" }));
  const undated = buildSlyPlan(base({ examDate: null }));
  assert.equal(far.pacingMode, "far");
  assert.equal(far.daysUntilExam, 22);
  assert.match(far.pacingNote, /not started/);
  assert.equal(middle.pacingMode, "middle");
  assert.equal(middle.daysUntilExam, 12);
  assert.match(middle.pacingNote, /weak and shaky/);
  assert.equal(week.pacingMode, "exam_week");
  assert.equal(week.daysUntilExam, 7);
  assert.match(week.pacingNote, /No new LOs/);
  assert.equal(undated.pacingMode, "middle");
  assert.match(slyPacingNote("middle", "pfq"), /objectives/);
  assert.doesNotMatch(far.pacingNote, /\u2014|\u2013/);
});

test("far favours not started then weak; middle favours weak then shaky", () => {
  const planOrder = [1, 2, 3, 4, 5];
  const bands = [
    { loNumber: 1, band: "shaky" },
    { loNumber: 2, band: "weak" },
    { loNumber: 3, band: "strong" },
    { loNumber: 4, band: "not_started" },
    { loNumber: 5, band: "strong" },
  ];
  assert.equal(
    pickPacingLo({ mode: "far", planOrder, sealed: new Set(), bands }),
    4,
  );
  assert.equal(
    pickPacingLo({
      mode: "far",
      planOrder,
      sealed: new Set([3, 4, 5]),
      bands,
    }),
    2,
  );
  assert.equal(
    pickPacingLo({
      mode: "far",
      planOrder,
      sealed: new Set(),
      bands: [{ loNumber: 2, band: "weak" }],
    }),
    1,
  );
  assert.equal(
    pickPacingLo({ mode: "middle", planOrder, sealed: new Set(), bands }),
    2,
  );
  assert.equal(
    pickPacingLo({
      mode: "middle",
      planOrder,
      sealed: new Set([2]),
      bands,
    }),
    1,
  );
  assert.equal(
    pickPacingLo({
      mode: "middle",
      planOrder,
      sealed: new Set(),
      bands: [{ loNumber: 4, band: "not_started" }],
    }),
    null,
  );
  assert.equal(
    pickPacingLo({ mode: "exam_week", planOrder, sealed: new Set(), bands }),
    null,
  );
});

test("due deck and recall offers name the day and the activity", () => {
  assert.equal(
    deckRetryOffer(TUESDAY, NOW),
    "You got this wrong on Tuesday. Want another go?",
  );
  assert.equal(
    deckRetryOffer(YESTERDAY, NOW),
    "You got this wrong yesterday. Want another go?",
  );
  assert.equal(
    deckRetryOffer(NOW, NOW),
    "You got this wrong today. Want another go?",
  );
  const pair = recallRetryOffer(
    {
      activityType: "pairup",
      item: "CPI",
      chosen: "schedule",
      at: YESTERDAY,
    },
    NOW,
  );
  assert.equal(
    pair,
    "You paired CPI with schedule in Pair up yesterday. Want another go?",
  );
  assert.match(
    recallRetryOffer(
      {
        activityType: "lineup",
        item: null,
        chosen: "Define | Plan | Close",
        at: TUESDAY,
      },
      NOW,
    ),
    /Line up on Tuesday/,
  );
  assert.match(
    recallRetryOffer(
      {
        activityType: "groupup",
        item: "benefits",
        chosen: "outputs",
        at: YESTERDAY,
      },
      NOW,
    ),
    /Group up yesterday/,
  );
  assert.doesNotMatch(pair, /\u2014|\u2013/);
});

test("a due offer is first and two correct answers clear the deck item", () => {
  const plan = buildSlyPlan(
    base({
      leadOffer: {
        rule: "retries_due",
        title: "You got this wrong on Tuesday. Want another go?",
        minutes: 8,
        href: "/dashboard/practice",
        loNumber: null,
      },
      pacingLoNumber: 6,
    }),
  );
  assert.equal(plan.items[0].title, "You got this wrong on Tuesday. Want another go?");
  assert.equal(plan.items[0].href, "/dashboard/practice");
  assert.equal(plan.items.filter((item) => item.rule === "retries_due").length, 1);
  const weak = plan.items.find((item) => item.rule === "weakest_lo");
  assert.equal(weak.loNumber, 6);

  const missed = scheduleAfterMiss(TUESDAY);
  const once = scheduleAfterCorrect(missed, YESTERDAY);
  assert.equal(once.clearedAt, null);
  assert.equal(once.correctStreak, 1);
  const twice = scheduleAfterCorrect(once, NOW);
  assert.equal(twice.correctStreak, 2);
  assert.ok(twice.clearedAt);
});

test("exam week still offers the due item and does not add a new LO", () => {
  const plan = buildSlyPlan(
    base({
      examDate: "2026-12-18",
      leadOffer: {
        rule: "retries_due",
        title: "You paired CPI with schedule in Pair up yesterday. Want another go?",
        minutes: 8,
        href: "/lo/4?stage=1",
        loNumber: null,
      },
      pacingLoNumber: 6,
    }),
  );
  assert.equal(plan.pacingMode, "exam_week");
  assert.equal(plan.items[0].rule, "retries_due");
  assert.equal(plan.items.some((item) => item.rule === "weakest_lo"), false);
  assert.equal(plan.items.some((item) => item.loNumber != null), false);
});

test("coach prompt carries the offer and the pacing mode", () => {
  const pack = buildContextPack({
    lo: {
      loNumber: 1,
      title: "Life cycles",
      learningOutcomes: [],
      definitions: [],
      misconceptions: [],
      recap: [],
      examTips: [],
    },
    questionIds: ["q-1"],
  });
  const plain = buildSlyCoachPrompt(pack);
  assert.doesNotMatch(plain, /Retry and pacing/);
  const section = formatRetryCoachSection({
    mode: "middle",
    course: "pmq",
    offerText: "You paired CPI with schedule in Pair up yesterday. Want another go?",
    favouredLo: 4,
  });
  const prompt = buildSlyCoachPrompt(pack, section);
  assert.match(prompt, /Offer this first/);
  assert.match(prompt, /Pair up yesterday/);
  assert.match(prompt, /middle setting/);
  assert.match(prompt, /Next favoured LO: 4/);
  assert.match(prompt, /Two correct answers in a row clear/);
});

import assert from "node:assert/strict";
import test from "node:test";
import { slyEntryPoint, slySessionEvents, weakestSessionHref } from "../src/lib/sly/session-analytics.ts";

const STARTED = "2026-12-18T11:00:00.000Z";
const NOW = Date.parse("2026-12-18T11:02:00.000Z");

const facts = {
  course: "pmq",
  loNumber: 4,
  bandKey: "weak",
  startedAt: STARTED,
};

function plan() {
  return {
    ok: true,
    sessionId: "s1",
    step: "plan",
    loLabel: "LO 4",
    scoreBefore: 30,
    bandLabel: "Weak",
    outline: ["Warm up"],
    endsAt: STARTED,
    ...facts,
  };
}

function card(step, extra = {}) {
  return {
    ok: true,
    sessionId: "s1",
    step,
    index: 1,
    total: 3,
    questionId: "q1",
    prompt: "stem",
    options: [{ value: "a", label: "A" }],
    hint: null,
    endsAt: STARTED,
    feedback: null,
    ...facts,
    ...extra,
  };
}

const feedback = {
  correct: true,
  verdict: "Yes",
  detail: "Because",
  misconception: null,
  loHref: null,
  loLabel: null,
};

test("unknown entry points default to the dashboard", () => {
  assert.equal(slyEntryPoint("tutor"), "tutor");
  assert.equal(slyEntryPoint("nope"), "dashboard");
  assert.equal(weakestSessionHref("sly"), "/dashboard/sly/session?from=sly");
});

test("leaving the plan starts the session and answering a card records the attempt", () => {
  const started = slySessionEvents({
    prev: plan(),
    next: card("warmup"),
    entryPoint: "dashboard",
    nowMs: NOW,
  });
  assert.equal(started.length, 1);
  assert.equal(started[0].name, "sly_session_started");
  assert.deepEqual(started[0].props, {
    type: "fix_weakest",
    course: "pmq",
    lo_id: 4,
    entry_point: "dashboard",
    band_before: "weak",
  });

  const answered = slySessionEvents({
    prev: card("warmup", { hint: "think about float" }),
    next: card("warmup", { feedback }),
    entryPoint: "sly",
    nowMs: NOW,
  });
  assert.equal(answered.length, 1);
  assert.equal(answered[0].name, "sly_card_answered");
  assert.deepEqual(answered[0].props, {
    question_id: "q1",
    correct: true,
    attempt: 1,
    hint_shown: true,
  });

  const retry = slySessionEvents({
    prev: card("retry"),
    next: card("retry", { feedback: { ...feedback, correct: false } }),
    entryPoint: "tutor",
    nowMs: NOW,
  });
  assert.equal(retry[0].props.attempt, 2);
  assert.equal(retry[0].props.hint_shown, false);
});

test("the same view twice fires nothing", () => {
  const view = card("warmup", { feedback });
  const events = slySessionEvents({
    prev: view,
    next: view,
    entryPoint: "dashboard",
    nowMs: NOW,
  });
  assert.deepEqual(events, []);
});

test("leaving early from the plan is abandoned and a finished check is completed", () => {
  const left = slySessionEvents({
    prev: plan(),
    next: {
      ok: true,
      sessionId: "s1",
      step: "summary",
      loLabel: "LO 4",
      scoreBefore: 30,
      scoreAfter: 30,
      bandBefore: "Weak",
      bandAfter: "Weak",
      comeback: "Back",
      loHref: "/lo/4",
      status: "left_early",
      timedOut: false,
      checkCorrect: 0,
      checkTotal: 0,
      creditsUsed: 0,
      ...facts,
    },
    entryPoint: "dashboard",
    nowMs: NOW,
  });
  assert.equal(left.length, 1);
  assert.equal(left[0].name, "sly_session_abandoned");
  assert.deepEqual(left[0].props, { step_reached: "plan", duration_s: 120 });

  const done = slySessionEvents({
    prev: card("fresh"),
    next: {
      ok: true,
      sessionId: "s1",
      step: "summary",
      loLabel: "LO 4",
      scoreBefore: 30,
      scoreAfter: 70,
      bandBefore: "Weak",
      bandAfter: "Shaky",
      comeback: "Back",
      loHref: "/lo/4",
      status: "completed",
      timedOut: false,
      checkCorrect: 2,
      checkTotal: 3,
      creditsUsed: 0,
      ...facts,
    },
    entryPoint: "tutor",
    nowMs: NOW,
  });
  assert.equal(done.length, 1);
  assert.equal(done[0].name, "sly_session_completed");
  assert.equal(done[0].props.credits_used, 0);
  assert.equal(done[0].props.check_correct, 2);
  assert.equal(done[0].props.score_after, 70);
  assert.equal(JSON.stringify(done).includes("stem"), false);
});

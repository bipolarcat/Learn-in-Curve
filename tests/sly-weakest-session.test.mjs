import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { aggregateMastery } from "../src/lib/sly/mastery.ts";
import { slyAnswerToMastery } from "../src/lib/sly/mastery-job.ts";
import { reviewMigration } from "../scripts/migration-guard.mjs";
import {
  buildSessionPlan,
  comebackLine,
  formatSessionClock,
  orderWeakLos,
  priorMissCount,
  sessionFeedback,
  sessionHint,
  sessionPosition,
  WEAKEST_SESSION_LIMIT_MS,
} from "../src/lib/sly/weakest-session.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("weakest LO prefers weak, then the lowest score", () => {
  const [first] = orderWeakLos([
    { loNumber: 4, score: 80, band: "strong", itemCount: 5 },
    { loNumber: 2, score: 60, band: "shaky", itemCount: 5 },
    { loNumber: 9, score: 40, band: "weak", itemCount: 4 },
    { loNumber: 3, score: 20, band: "weak", itemCount: 4 },
  ]);
  assert.equal(first.loNumber, 3);
});

test("warm-up uses misses first and the fresh check stays unseen", () => {
  const plan = buildSessionPlan({
    questionIds: ["a", "b", "c", "d", "e", "f"],
    missedIds: ["b"],
    seenIds: ["a", "b"],
  });
  assert.deepEqual(plan.warmupIds, ["b", "c", "d"]);
  assert.deepEqual(plan.freshIds, ["e", "f"]);
});

test("session walks plan, retry, fresh check, then summary", () => {
  const plan = { warmupIds: ["a", "b"], freshIds: ["c", "d"] };
  const base = {
    begun: true,
    hold: false,
    ...plan,
    elapsedMs: 0,
  };
  assert.equal(
    sessionPosition({ ...base, begun: false, answers: [] }).kind,
    "plan",
  );
  assert.equal(
    sessionPosition({ ...base, answers: [] }).questionId,
    "a",
  );
  const afterWarmup = [
    { questionId: "a", step: "warmup", correct: false },
    { questionId: "b", step: "warmup", correct: true },
  ];
  const retry = sessionPosition({ ...base, answers: afterWarmup });
  assert.equal(retry.kind, "question");
  assert.equal(retry.step, "retry");
  assert.equal(retry.questionId, "a");
  const afterRetry = [
    ...afterWarmup,
    { questionId: "a", step: "retry", correct: false },
  ];
  const fresh = sessionPosition({ ...base, answers: afterRetry });
  assert.equal(fresh.step, "fresh");
  assert.equal(fresh.questionId, "c");
  const done = sessionPosition({
    ...base,
    answers: [
      ...afterRetry,
      { questionId: "c", step: "fresh", correct: true },
      { questionId: "d", step: "fresh", correct: true },
    ],
  });
  assert.equal(done.kind, "summary");
  assert.equal(done.timedOut, false);
});

test("10 minutes ends the session on the summary", () => {
  const phase = sessionPosition({
    begun: true,
    hold: false,
    warmupIds: ["a"],
    freshIds: [],
    answers: [],
    elapsedMs: WEAKEST_SESSION_LIMIT_MS,
  });
  assert.deepEqual(phase, { kind: "summary", timedOut: true });
});

test("a second miss shows the misconception and the LO link", () => {
  const first = sessionFeedback({
    correct: false,
    step: "warmup",
    priorMisses: 0,
    explanation: "CPI tracks cost. SPI tracks schedule.",
    misconception: { myth: "CPI is schedule.", reality: "CPI is cost." },
    loHref: "/courses/pmq-in-5-days/lo/4",
    loLabel: "LO 4",
  });
  assert.equal(first.misconception, null);
  assert.equal(first.loHref, null);

  const second = sessionFeedback({
    correct: false,
    step: "retry",
    priorMisses: priorMissCount(
      [{ questionId: "a", step: "warmup", correct: false }],
      "a",
    ),
    explanation: "CPI tracks cost. SPI tracks schedule.",
    misconception: { myth: "CPI is schedule.", reality: "CPI is cost." },
    loHref: "/courses/pmq-in-5-days/lo/4",
    loLabel: "LO 4",
  });
  assert.equal(second.loHref, "/courses/pmq-in-5-days/lo/4");
  assert.equal(second.misconception.myth, "CPI is schedule.");
  assert.match(second.detail, /CPI tracks cost/);
});

test("hint keeps the rest of the explanation back", () => {
  assert.equal(
    sessionHint("CPI tracks cost. SPI tracks schedule."),
    "CPI tracks cost.",
  );
  assert.match(sessionHint("Only one sentence."), /opposite of the definition/);
});

test("comeback names the deck after a miss", () => {
  assert.match(comebackLine(true, "weak"), /Mistakes deck/);
  assert.match(comebackLine(false, "strong"), /good shape/);
  assert.match(comebackLine(false, "shaky"), /3 days/);
});

test("sly answers change the mastery score", () => {
  const courseId = "course-1";
  const before = aggregateMastery([
    { courseId, loNumber: 4, correct: true, source: "quiz" },
    { courseId, loNumber: 4, correct: false, source: "quiz" },
    { courseId, loNumber: 4, correct: false, source: "quiz" },
  ]);
  const sly = slyAnswerToMastery({
    course_id: courseId,
    lo_number: 4,
    correct: true,
  });
  const after = aggregateMastery([
    { courseId, loNumber: 4, correct: true, source: "quiz" },
    { courseId, loNumber: 4, correct: false, source: "quiz" },
    { courseId, loNumber: 4, correct: false, source: "quiz" },
    sly,
  ]);
  assert.equal(before[0].score, 33);
  assert.equal(after[0].score, 50);
  assert.equal(after[0].quizCount, 4);
  assert.equal(after[0].itemCount, 4);
  assert.notEqual(before[0].score, after[0].score);
});

test("session clock stays minutes and seconds", () => {
  assert.equal(formatSessionClock(10 * 60 * 1000), "10:00");
  assert.equal(formatSessionClock(65000), "1:05");
});

test("sly session migration is additive", () => {
  const sql = fs.readFileSync(
    path.join(root, "supabase/migrations/20261217210000_sly_session_answers.sql"),
    "utf8",
  );
  const review = reviewMigration(sql);
  assert.equal(review.ok, true, review.reasons.join("; "));
});

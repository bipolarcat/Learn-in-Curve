import assert from "node:assert/strict";
import test from "node:test";
import {
  DECK_INTERVAL_DAYS,
  addUtcDays,
  isDue,
  mergeIncomingMiss,
  scheduleAfterCorrect,
  scheduleAfterMiss,
  starterLastQuizMisses,
  upsertDeckRows,
} from "../src/lib/v4/mistakes-deck.ts";

const T0 = new Date("2026-01-01T12:00:00.000Z");

test("intervals are day 1, 3 and 7 after a miss", () => {
  assert.deepEqual([...DECK_INTERVAL_DAYS], [1, 3, 7]);
  const miss = scheduleAfterMiss(T0);
  assert.equal(miss.nextDueAt.toISOString(), addUtcDays(T0, 1).toISOString());
  const firstCorrect = scheduleAfterCorrect(miss, addUtcDays(T0, 1));
  assert.equal(firstCorrect.clearedAt, null);
  assert.equal(firstCorrect.correctStreak, 1);
  assert.equal(
    firstCorrect.nextDueAt.toISOString(),
    addUtcDays(T0, 3).toISOString(),
  );
  const secondCorrect = scheduleAfterCorrect(firstCorrect, addUtcDays(T0, 3));
  assert.ok(secondCorrect.clearedAt);
  assert.equal(secondCorrect.correctStreak, 2);
});

test("two correct in a row clears; a miss resets", () => {
  const miss = scheduleAfterMiss(T0);
  const day1 = addUtcDays(T0, 1);
  const wrongAgain = scheduleAfterMiss(day1);
  assert.equal(wrongAgain.correctStreak, 0);
  assert.equal(
    wrongAgain.nextDueAt.toISOString(),
    addUtcDays(day1, 1).toISOString(),
  );
  const afterReset = scheduleAfterCorrect(wrongAgain, addUtcDays(day1, 1));
  assert.equal(afterReset.correctStreak, 1);
  assert.equal(afterReset.clearedAt, null);
});

test("sync is idempotent for the same miss", () => {
  const miss = {
    course: "pmq",
    questionId: "q1",
    missedAt: T0,
  };
  const first = upsertDeckRows([], [miss, miss]);
  assert.equal(first.rows.length, 1);
  assert.equal(first.inserted, 1);
  const second = upsertDeckRows(first.rows, [miss]);
  assert.equal(second.inserted, 0);
  assert.equal(second.updated, 0);
  assert.equal(
    second.rows[0].nextDueAt.toISOString(),
    first.rows[0].nextDueAt.toISOString(),
  );
});

test("a later miss on the same question resets the schedule", () => {
  const t1 = addUtcDays(T0, 10);
  const existing = {
    course: "pmq",
    questionId: "q1",
    firstMissedAt: T0,
    ...scheduleAfterCorrect(scheduleAfterMiss(T0), addUtcDays(T0, 1)),
  };
  const { row, changed } = mergeIncomingMiss(existing, {
    course: "pmq",
    questionId: "q1",
    missedAt: t1,
  });
  assert.equal(changed, true);
  assert.equal(row.correctStreak, 0);
  assert.equal(row.nextDueAt.toISOString(), addUtcDays(t1, 1).toISOString());
});

test("insert sets first_missed_at to the earliest miss and never overwrites it", () => {
  const later = addUtcDays(T0, 10);
  const first = upsertDeckRows(
    [],
    [
      { course: "pmq", questionId: "q1", missedAt: later },
      { course: "pmq", questionId: "q1", missedAt: T0 },
    ],
  );
  assert.equal(first.rows[0].firstMissedAt.toISOString(), T0.toISOString());
  const second = upsertDeckRows(first.rows, [
    { course: "pmq", questionId: "q1", missedAt: addUtcDays(T0, 20) },
  ]);
  assert.equal(second.rows[0].firstMissedAt.toISOString(), T0.toISOString());
  assert.equal(
    second.rows[0].lastMissedAt.toISOString(),
    addUtcDays(T0, 20).toISOString(),
  );
});

test("due when next_due_at is now or past, not when cleared", () => {
  const open = {
    course: "pmq",
    questionId: "q1",
    firstMissedAt: T0,
    ...scheduleAfterMiss(T0),
  };
  assert.equal(isDue(open, T0), false);
  assert.equal(isDue(open, addUtcDays(T0, 1)), true);
  const cleared = scheduleAfterCorrect(
    scheduleAfterCorrect(open, addUtcDays(T0, 1)),
    addUtcDays(T0, 3),
  );
  assert.equal(
    isDue({ course: "pmq", questionId: "q1", ...cleared }, addUtcDays(T0, 10)),
    false,
  );
});

test("starter last-quiz filter keeps one quiz key", () => {
  const rows = [
    { attemptedAt: T0, context: "practice_quiz", lo: "LO1", wrong: true },
    {
      attemptedAt: addUtcDays(T0, 1),
      context: "quiz_set_2",
      lo: "LO2",
      wrong: true,
    },
    {
      attemptedAt: addUtcDays(T0, 1),
      context: "quiz_set_2",
      lo: "LO2",
      wrong: true,
    },
  ];
  const kept = starterLastQuizMisses(rows, (r) => `${r.context}:${r.lo}`);
  assert.equal(kept.length, 2);
  assert.ok(kept.every((r) => r.context === "quiz_set_2"));
});

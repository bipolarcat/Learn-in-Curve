import assert from "node:assert/strict";
import test from "node:test";
import {
  POCKET_SECONDS,
  POCKET_SIZE,
  assemblePocketIds,
  formatPocketClock,
  gradePocketChoice,
  pfqPocketQuestionAllowed,
  pmqPocketContextAllowed,
  selectPocketQuestions,
} from "../src/lib/v4/pocket-practice.ts";

const stableRandom = () => 0.999;

test("pocket set is 5 questions and 2 minutes", () => {
  assert.equal(POCKET_SIZE, 5);
  assert.equal(POCKET_SECONDS, 120);
  assert.equal(formatPocketClock(120), "2:00");
  assert.equal(formatPocketClock(9), "0:09");
  assert.equal(formatPocketClock(0), "0:00");
  assert.equal(formatPocketClock(-4), "0:00");
});

test("due retries come first, then weak LOs round-robin, never duplicates", () => {
  const ids = assemblePocketIds({
    dueIds: ["due-1"],
    scores: [
      { loNumber: 1, correct: 1, total: 10 },
      { loNumber: 2, correct: 2, total: 10 },
      { loNumber: 3, correct: 10, total: 10 },
    ],
    bank: [
      { id: "due-1", loNumber: 1 },
      { id: "a", loNumber: 1 },
      { id: "b", loNumber: 1 },
      { id: "c", loNumber: 2 },
      { id: "d", loNumber: 2 },
      { id: "e", loNumber: 3 },
      { id: "f", loNumber: 3 },
    ],
    deckIds: ["due-1"],
    random: stableRandom,
  });
  assert.deepEqual(ids, ["due-1", "a", "c", "b", "d"]);
});

test("a learner with no mistakes still gets a full set from the bank", () => {
  const ids = assemblePocketIds({
    dueIds: [],
    scores: [],
    bank: [
      { id: "a", loNumber: 1 },
      { id: "b", loNumber: 1 },
      { id: "c", loNumber: 2 },
      { id: "d", loNumber: 2 },
      { id: "e", loNumber: 3 },
      { id: "f", loNumber: 3 },
    ],
    deckIds: [],
    random: stableRandom,
  });
  assert.deepEqual(ids, ["a", "b", "c", "d", "e"]);
});

test("scheduled deck questions are not pulled early when other bank questions exist", () => {
  const ids = assemblePocketIds({
    dueIds: [],
    scores: [],
    bank: [
      { id: "later", loNumber: 1 },
      { id: "a", loNumber: 2 },
      { id: "b", loNumber: 2 },
      { id: "c", loNumber: 3 },
      { id: "d", loNumber: 3 },
      { id: "e", loNumber: 4 },
    ],
    deckIds: ["later"],
    random: stableRandom,
  });
  assert.equal(ids.includes("later"), false);
  assert.equal(ids.length, 5);
});

test("select caps at 5 and skips blanks", () => {
  const ids = selectPocketQuestions({
    dueIds: ["a", "a", ""],
    weakGroups: [{ ids: ["b", "c", "d", "e", "f", "g"] }],
    fallbackIds: ["h"],
  });
  assert.deepEqual(ids, ["a", "b", "c", "d", "e"]);
});

test("grading matches a letter key, or the option text when the bank stores text", () => {
  assert.equal(
    gradePocketChoice({
      expected: "B",
      submitted: "b",
      options: ["One", "Two"],
    }),
    true,
  );
  assert.equal(
    gradePocketChoice({
      expected: "a",
      submitted: "b",
      options: ["a", "Two"],
    }),
    false,
  );
  assert.equal(
    gradePocketChoice({
      expected: "Gate review",
      submitted: "a",
      options: ["Gate review", "Other"],
    }),
    true,
  );
});

test("starter cannot open a paid quiz set unless it is already on the deck", () => {
  assert.equal(pmqPocketContextAllowed("practice_quiz", "starter", false), true);
  assert.equal(pmqPocketContextAllowed("quiz_set_2", "starter", false), false);
  assert.equal(pmqPocketContextAllowed("quiz_set_2", "starter", true), true);
  assert.equal(pmqPocketContextAllowed("mock_exam", "pro", false), false);
  assert.equal(pmqPocketContextAllowed("quiz_set_8", "ai_pro", false), true);
});

test("starter PFQ fill stays on the free sample", () => {
  assert.equal(
    pfqPocketQuestionAllowed({
      tier: "starter",
      inDeck: false,
      active: true,
      type: "single",
      mockSet: null,
      inFreeSample: false,
    }),
    false,
  );
  assert.equal(
    pfqPocketQuestionAllowed({
      tier: "starter",
      inDeck: false,
      active: true,
      type: "single",
      mockSet: null,
      inFreeSample: true,
    }),
    true,
  );
  assert.equal(
    pfqPocketQuestionAllowed({
      tier: "pro",
      inDeck: false,
      active: true,
      type: "single",
      mockSet: 1,
      inFreeSample: false,
    }),
    false,
  );
  assert.equal(
    pfqPocketQuestionAllowed({
      tier: "pro",
      inDeck: true,
      active: true,
      type: "single",
      mockSet: 1,
      inFreeSample: false,
    }),
    true,
  );
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  filterDeckQuestionIds,
  gradeDeckAnswer,
  toDeckQuestion,
} from "../src/lib/v4/deck-retry.ts";
import { pocketOptionEntries } from "../src/lib/v4/pocket-practice.ts";

/** Live miss from LIC-265. Other options are stand-ins; C is the right answer. */
const PMQ_QUESTION_ID = "7e60d855-4fb9-4879-9591-14da6caf2571";
const PMQ_RIGHT =
  "Log the CR, assess the impact and discuss the options with the stakeholder.";

const PMQ_OPTIONS = ["Leave it", "Reject it", PMQ_RIGHT, "Do it now"];

test("array options with a letter key mark C, including the live PMQ miss", () => {
  const entries = pocketOptionEntries(PMQ_OPTIONS);
  const picked = entries.find((entry) => entry.label.includes(PMQ_RIGHT));
  assert.equal(picked?.value, "c");

  const right = gradeDeckAnswer({
    questionType: "multiple_choice",
    expected: "C",
    submitted: picked.value,
    options: PMQ_OPTIONS,
  });
  assert.equal(right.correct, true);
  assert.equal(right.gaps, null);

  const textInsteadOfLetter = gradeDeckAnswer({
    questionType: "multiple_choice",
    expected: "C",
    submitted: PMQ_RIGHT,
    options: PMQ_OPTIONS,
  });
  assert.equal(textInsteadOfLetter.correct, false);

  const wrongLetter = gradeDeckAnswer({
    questionType: "multiple_choice",
    expected: "C",
    submitted: "a",
    options: PMQ_OPTIONS,
  });
  assert.equal(wrongLetter.correct, false);

  const shaped = toDeckQuestion({
    id: PMQ_QUESTION_ID,
    prompt: "A stakeholder asks for a change.",
    kind: "pmq",
    questionType: "multiple_choice",
    options: PMQ_OPTIONS,
  });
  assert.equal(shaped?.id, PMQ_QUESTION_ID);
  assert.equal(shaped?.questionType, "multiple_choice");
});

test("object options with a letter key mark PFQ the same way", () => {
  const options = { a: "One", b: "Two", c: "Three", d: "Four" };
  assert.equal(
    gradeDeckAnswer({
      questionType: "multiple_choice",
      expected: "C",
      submitted: "c",
      options,
    }).correct,
    true,
  );
  assert.equal(
    gradeDeckAnswer({
      questionType: "multiple_choice",
      expected: "C",
      submitted: "b",
      options,
    }).correct,
    false,
  );

  const shaped = toDeckQuestion({
    id: "pfq-1",
    prompt: "Which one?",
    kind: "pfq",
    questionType: null,
    options,
  });
  assert.equal(shaped?.kind, "pfq");
  assert.equal(shaped?.questionType, "multiple_choice");
});

test("select_from_list marks each gap", () => {
  const options = {
    a: ["Sustainability", "Social impact"],
    b: ["Environmental impact", "Economic impact"],
  };
  const expected = { a: "Sustainability", b: "Environmental impact" };
  const right = gradeDeckAnswer({
    questionType: "select_from_list",
    expected,
    submitted: { a: "Sustainability", b: "Environmental impact" },
    options,
  });
  assert.equal(right.correct, true);
  assert.deepEqual(right.gaps, { a: true, b: true });

  const wrong = gradeDeckAnswer({
    questionType: "select_from_list",
    expected,
    submitted: { a: "Sustainability", b: "Economic impact" },
    options,
  });
  assert.equal(wrong.correct, false);
  assert.deepEqual(wrong.gaps, { a: true, b: false });

  const shaped = toDeckQuestion({
    id: "drop-1",
    prompt: "__(a)__ and __(b)__.",
    kind: "pmq",
    questionType: "select_from_list",
    options,
  });
  assert.equal(shaped?.questionType, "select_from_list");
});

test("written answers stay out of the retry card and the id list", () => {
  const ids = filterDeckQuestionIds(
    [PMQ_QUESTION_ID, "short-1", "long-1", "drop-1"],
    {
      [PMQ_QUESTION_ID]: "multiple_choice",
      "short-1": "short_answer",
      "long-1": "long_answer",
      "drop-1": "select_from_list",
    },
  );
  assert.deepEqual(ids, [PMQ_QUESTION_ID, "drop-1"]);

  assert.equal(
    toDeckQuestion({
      id: "short-1",
      prompt: "Write a short answer.",
      kind: "pmq",
      questionType: "short_answer",
      options: null,
    }),
    null,
  );
  assert.equal(
    toDeckQuestion({
      id: "long-1",
      prompt: "Write a long answer.",
      kind: "pmq",
      questionType: "long_answer",
      options: ["not", "a", "choice"],
    }),
    null,
  );
});

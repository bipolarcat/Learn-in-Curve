import assert from "node:assert/strict";
import test from "node:test";
import { formatTutorReplyForDisplay } from "../src/lib/tutor/format-reply-display.ts";
import {
  filterQuestionIdsAlreadyAsked,
  isTutorGeneralScope,
  questionStemsInHistory,
  TUTOR_GENERAL_SCOPE,
} from "../src/lib/tutor/general-chat.ts";

test("formatTutorReplyForDisplay puts A-D options on their own lines", () => {
  const raw =
    "Which is a risk? A. Rain might fall B. Rain has fallen C. Bring cups D. Count chairs";
  const shown = formatTutorReplyForDisplay(raw);
  assert.match(shown, /Which is a risk\?\n\nA\. Rain might fall/);
  assert.match(shown, /\n\nB\. Rain has fallen/);
  assert.match(shown, /\n\nC\. Bring cups/);
  assert.match(shown, /\n\nD\. Count chairs/);
});

test("formatTutorReplyForDisplay leaves already-split options alone", () => {
  const raw = "Stem?\n\nA. One\n\nB. Two";
  assert.equal(formatTutorReplyForDisplay(raw), raw);
  assert.equal(formatTutorReplyForDisplay("Stem?\n\nA. One\nB. Two"), raw);
});

test("isTutorGeneralScope", () => {
  assert.equal(isTutorGeneralScope(TUTOR_GENERAL_SCOPE), true);
  assert.equal(isTutorGeneralScope("chat"), false);
});

test("questionStemsInHistory and filterQuestionIdsAlreadyAsked", () => {
  const stems = questionStemsInHistory([
    {
      role: "assistant",
      content:
        "Which life cycle finishes one phase before the next starts?\n\nA. Linear\n\nB. Iterative",
    },
    { role: "user", content: "A" },
  ]);
  assert.equal(stems.length, 1);
  assert.match(stems[0], /Which life cycle/);

  const kept = filterQuestionIdsAlreadyAsked(
    [
      { id: "1", prompt: "Which life cycle finishes one phase before the next starts?" },
      { id: "2", prompt: "What is a risk?" },
    ],
    stems,
  );
  assert.deepEqual(
    kept.map((r) => r.id),
    ["2"],
  );
});

test("questionStemsInHistory keeps questions only, and finds run-on options", () => {
  const stems = questionStemsInHistory([
    {
      role: "assistant",
      content:
        "A risk is an uncertain event that might happen in the future.\n\nWhat does an extended life cycle help prevent?\n\nA. One\n\nB. Two",
    },
    {
      role: "assistant",
      content: "Which of these is a threat response? A. Avoid B. Enhance C. Share",
    },
  ]);
  assert.deepEqual(stems, [
    "What does an extended life cycle help prevent?",
    "Which of these is a threat response?",
  ]);
});

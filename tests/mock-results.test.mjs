import assert from "node:assert/strict";
import test from "node:test";
import { loNumberFromLabel } from "../src/lib/pmq/lo-number.ts";
import {
  marksLostByLo,
  paperHasNoAnswers,
  pmqTopicName,
  whyItsRight,
} from "../src/lib/v4/mock-results.ts";

test("both PMQ label formats map to an LO", () => {
  assert.equal(loNumberFromLabel("LO9"), 9);
  assert.equal(loNumberFromLabel("9a, 9b"), 9);
  assert.equal(loNumberFromLabel(""), null);
});

test("marks lost per LO add up to the total lost", () => {
  const { rows, totalLost } = marksLostByLo({
    items: [
      { questionId: "a", score: 1, marks: 5, loNumber: 9 },
      { questionId: "b", score: 0, marks: 2, loNumber: 9 },
      { questionId: "c", score: 1, marks: 1, loNumber: 1 },
      { questionId: "d", score: 2, marks: 2, loNumber: 3 },
    ],
    loHref: (n) => `/lo/${n}?stage=practice`,
    unit: "LO",
  });
  assert.equal(totalLost, 6);
  assert.equal(
    rows.reduce((sum, row) => sum + row.lost, 0),
    6,
  );
  assert.equal(rows[0].loNumber, 9);
  assert.equal(rows[0].lost, 6);
});

test("why it's right only uses existing explanations on misses", () => {
  const rows = whyItsRight([
    {
      questionId: "a",
      loNumber: 1,
      explanation: "Because governance.",
      missed: true,
    },
    { questionId: "b", loNumber: 1, explanation: "Skip", missed: false },
    { questionId: "c", loNumber: 2, explanation: "  ", missed: true },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].questionId, "a");
});

test("marks lost can use the topic name", () => {
  const { rows } = marksLostByLo({
    items: [{ questionId: "a", score: 0, marks: 1, loNumber: 1 }],
    loHref: (n) => `/lo/${n}`,
    unit: "LO",
    topicName: pmqTopicName,
  });
  assert.equal(rows[0].label, "Life cycles");
});

test("a paper with no submitted answers is empty", () => {
  assert.equal(paperHasNoAnswers([null, null]), true);
  assert.equal(paperHasNoAnswers([null, "A"]), false);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildV4PracticeModel } from "../src/lib/v4/practice-model.ts";

function assertNoPerLoRows(model) {
  assert.equal("quizLos" in model, false);
  assert.equal("recallLos" in model, false);
  for (const value of Object.values(model)) {
    if (!Array.isArray(value)) continue;
    for (const item of value) {
      if (item && typeof item === "object") {
        assert.equal("loNumber" in item, false);
      }
    }
  }
}

test("practice loader model returns mocks and the deck, with no per-LO rows", () => {
  const pmq = buildV4PracticeModel({
    course: "pmq",
    tier: "starter",
    dueCount: 2,
    questions: [],
  });
  assertNoPerLoRows(pmq);
  assert.equal(pmq.dueCount, 2);
  assert.equal(pmq.mocks.length, 4);
  assert.equal(pmq.starterCapped, true);
  assert.equal(pmq.starterLockHref, "/courses/pmq-in-5-days/pricing");
  assert.equal(
    pmq.mocks.every((row) => row.label.startsWith("Mock exam")),
    true,
  );

  const pfq = buildV4PracticeModel({
    course: "pfq",
    tier: "pro",
    dueCount: 0,
    questions: [{ id: "q1" }],
  });
  assertNoPerLoRows(pfq);
  assert.equal(pfq.mocks.length, 3);
  assert.equal(pfq.questions.length, 1);
  assert.equal(pfq.starterCapped, false);
  assert.equal(pfq.starterLockHref, null);
  assert.equal(
    pfq.mocks.every((row) => row.locked === false),
    true,
  );
});

test("practice loader returns that model and does not build per-LO rows", () => {
  const loader = readFileSync(
    new URL("../src/lib/v4/load-practice.ts", import.meta.url),
    "utf8",
  );
  assert.match(loader, /return buildV4PracticeModel\(/);
  assert.equal(loader.includes("quizLos"), false);
  assert.equal(loader.includes("recallLos"), false);
  assert.equal(loader.includes("v4LoHref"), false);
});

test("practice screen lists Mistakes then Mocks, not quiz or recall by LO", () => {
  const view = readFileSync(
    new URL("../src/components/v4/practice/V4PracticeView.tsx", import.meta.url),
    "utf8",
  );
  assert.equal(view.includes("Quiz by LO"), false);
  assert.equal(view.includes("Recall"), false);
  assert.match(
    view,
    /Your Mistakes deck and full mocks\. Practice for each LO is inside the Course\./,
  );
  const mistakes = view.indexOf("Mistakes deck");
  const mocks = view.indexOf("Mocks");
  assert.ok(mistakes > -1 && mocks > mistakes);
});

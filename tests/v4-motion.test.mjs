import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { splitAnswerFeedback } from "../src/lib/v4/answer-feedback.ts";

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith(".tsx") || name.endsWith(".ts")) out.push(path);
  }
  return out;
}

test("v4 motion tokens sit in the feel range", () => {
  const css = readFileSync("src/styles/v4-tokens.css", "utf8");
  const tap = Number(css.match(/--v4-motion-tap:\s*(\d+)ms/)?.[1]);
  const panel = Number(css.match(/--v4-motion-panel:\s*(\d+)ms/)?.[1]);
  const slow = Number(css.match(/--v4-motion-slow:\s*(\d+)ms/)?.[1]);
  assert.equal(tap >= 120 && tap <= 160, true);
  assert.equal(panel >= 200 && panel <= 260, true);
  assert.equal(slow <= 300, true);
  assert.match(css, /--v4-ease-out:/);
  assert.match(css, /--v4-ease-in:/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /animation-name:\s*v4-fade/);
});

test("v4 components do not hard-code transition durations", () => {
  const bad = [];
  const re =
    /duration-(?!\[var\()(\d|\[[0-9])|transition(?:-[a-z[\]]+)?:\s*[^;{]*\d+ms/;
  for (const file of walk("src/components/v4")) {
    const text = readFileSync(file, "utf8");
    if (re.test(text)) bad.push(file);
  }
  assert.deepEqual(bad, []);
});

test("answer feedback splits verdict from explanation", () => {
  assert.deepEqual(splitAnswerFeedback("Correct - The sponsor owns the case."), {
    tone: "correct",
    verdict: "Correct",
    explanation: "The sponsor owns the case.",
  });
  assert.deepEqual(splitAnswerFeedback("Not quite - Review the definition."), {
    tone: "wrong",
    verdict: "Not quite",
    explanation: "Review the definition.",
  });
  assert.deepEqual(splitAnswerFeedback("1 of 2 correct. Check the second blank."), {
    tone: "neutral",
    verdict: "1 of 2 correct.",
    explanation: "Check the second blank.",
  });
  assert.deepEqual(splitAnswerFeedback("Already answered."), {
    tone: "neutral",
    verdict: "Already answered.",
    explanation: "",
  });
});

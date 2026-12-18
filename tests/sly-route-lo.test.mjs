import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { slyTurnGuard } from "../src/lib/sly/call-guards.ts";
import { buildSlyCoachPrompt } from "../src/lib/sly/coach-prompt.ts";
import { buildContextPack } from "../src/lib/sly/context-pack.ts";
import { loadLicLo } from "../src/lib/sly/load-lic-lo.ts";
import { generalCoachSection, routeLoFromMessage } from "../src/lib/sly/route-lo.ts";
import { buildSystemPrompt } from "../src/lib/tutor/buildSystemPrompt.ts";
import { v4SlyLessonLoForPath } from "../src/lib/v4/sly-lesson-lo.ts";

const los = Array.from({ length: 24 }, (_, index) => loadLicLo(index + 1));
const topics = los.map((lo) => ({
  loNumber: lo.loNumber,
  title: lo.title,
  terms: lo.definitions.map((item) => item.term),
}));

test("every LO loads from content/v2, which ships, and fits the call limit", () => {
  for (const lo of los) {
    assert.ok(lo.title && lo.definitions.length, `LO ${lo.loNumber}`);
    const pack = buildContextPack({
      lo,
      questionIds: Array.from({ length: 12 }, () => "x".repeat(36)),
    });
    const system = `${buildSlyCoachPrompt(pack, "r".repeat(900))}\n\n${generalCoachSection({ topics, matched: false })}`;
    const guard = slyTurnGuard({
      recentUserMessages: 0,
      systemPrompt: system,
      messages: [{ role: "user", content: "What is a risk?" }],
    });
    assert.equal(guard.ok, true, `LO ${lo.loNumber} prompt is too long`);
  }
});

test("a question routes to the LO it is about", () => {
  const cases = [
    ["What is the difference between a risk and an issue?", 23],
    ["Explain the critical path", 20],
    ["How does conflict escalation work?", 11],
    ["Quiz me on LO 5", 5],
    ["What is a linear life cycle?", 1],
    ["What does the PMQ exam cover?", null],
    ["Quiz me on one topic", null],
    ["thanks", null],
  ];
  for (const [message, expected] of cases) {
    assert.equal(routeLoFromMessage(message, topics), expected, message);
  }
});

test("an unmatched message never claims the suggested LO covers it", () => {
  const section = generalCoachSection({ topics, matched: false });
  assert.match(section, /LO 23: Risk and issue management/i);
  assert.match(section, /Do not say their question is covered/);
  assert.doesNotMatch(
    generalCoachSection({ topics, matched: true }),
    /context for this turn only/,
  );
  assert.match(section, /Do not steer them to a weakest topic/);
});

test("only a PMQ lesson sets the Sly tab lesson", () => {
  assert.equal(v4SlyLessonLoForPath("/courses/pmq-in-5-days/lo/23"), 23);
  assert.equal(v4SlyLessonLoForPath("/dashboard/sly"), "keep");
  assert.equal(v4SlyLessonLoForPath("/courses/pfq-in-2-days/learn/3"), null);
  assert.equal(v4SlyLessonLoForPath("/courses/pmq-in-5-days/mock/1"), null);
  assert.equal(v4SlyLessonLoForPath("/dashboard"), null);
});

test("the fallback Sly tab prompt never writes its own questions", () => {
  const input = { loNumber: 1, weakAreas: [] };
  assert.match(
    buildSystemPrompt({ ...input, mode: "general" }),
    /Never write your own practice question/,
  );
  assert.doesNotMatch(
    buildSystemPrompt({ ...input, mode: "guest" }),
    /Practice tab/,
  );
});

test("the Sly tab runs the coach, and desktop Escape does not close it", () => {
  const route = readFileSync("src/app/api/tutor/chat/route.ts", "utf8");
  assert.doesNotMatch(route, /!generalChat && v4SlyPossiblyOn/);
  assert.match(route, /general: generalChat/);
  const panel = readFileSync("src/components/pmq/AiTutorPanel.tsx", "utf8");
  assert.match(panel, /if \(inPage\) return;/);
});

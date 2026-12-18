import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  countRecentUserMessages,
  fitSlyInput,
  slyTurnGuard,
} from "../src/lib/sly/call-guards.ts";
import {
  SLY_MAX_INPUT_TOKENS,
  SLY_MAX_MESSAGES_PER_WINDOW,
  SLY_MESSAGE_WINDOW_MS,
  SLY_TRY_A_CARD,
} from "../src/lib/sly/cost-config.ts";
import {
  createOutOfScopeStripper,
  splitOutOfScope,
  SLY_OUT_OF_SCOPE_MARK,
} from "../src/lib/sly/out-of-scope.ts";
import { stripEmphasisMarkers } from "../src/lib/tutor/callTutorModel.ts";

const NOW = Date.parse("2026-12-18T12:00:00.000Z");

function userAt(minutesAgo) {
  return {
    role: "user",
    created_at: new Date(NOW - minutesAgo * 60_000).toISOString(),
  };
}

test("20 user messages in 10 minutes block the next one", () => {
  const recent = Array.from({ length: SLY_MAX_MESSAGES_PER_WINDOW }, () =>
    userAt(1),
  );
  assert.equal(countRecentUserMessages(recent, NOW), 20);
  const older = userAt(11);
  assert.equal(countRecentUserMessages([...recent.slice(0, 19), older], NOW), 19);
  const blocked = slyTurnGuard({
    recentUserMessages: 20,
    systemPrompt: "short",
    messages: [{ role: "user", content: "hello" }],
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.reason, "rate");
    assert.equal(blocked.reply, SLY_TRY_A_CARD);
  }
  const allowed = slyTurnGuard({
    recentUserMessages: 19,
    systemPrompt: "short",
    messages: [{ role: "user", content: "hello" }],
  });
  assert.equal(allowed.ok, true);
});

test("assistant rows and messages outside the window do not count", () => {
  const rows = [
    { role: "assistant", created_at: userAt(1).created_at },
    userAt(11),
    userAt(0),
  ];
  assert.equal(countRecentUserMessages(rows, NOW, SLY_MESSAGE_WINDOW_MS), 1);
});

test("oldest history is dropped before a short question is refused", () => {
  const fat = "word ".repeat(800);
  const prior = Array.from({ length: 12 }, (_, index) => ({
    role: index % 2 === 0 ? "user" : "assistant",
    content: fat,
  }));
  const current = { role: "user", content: "What is a benefit?" };
  const fitted = fitSlyInput("pack", [...prior, current]);
  assert.equal(fitted.blocked, false);
  assert.equal(fitted.messages.at(-1)?.content, current.content);
  assert.ok(fitted.messages.length < prior.length + 1);
});

test("a system prompt over the input cap is refused", () => {
  const systemPrompt = "x".repeat((SLY_MAX_INPUT_TOKENS + 10) * 4);
  const result = slyTurnGuard({
    recentUserMessages: 0,
    systemPrompt,
    messages: [{ role: "user", content: "hi" }],
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "input");
});

test("out of scope mark is stripped and not flashed", () => {
  const split = splitOutOfScope(`${SLY_OUT_OF_SCOPE_MARK} Look at LO 4.`);
  assert.equal(split.outOfScope, true);
  assert.equal(split.text, "Look at LO 4.");
  assert.equal(splitOutOfScope("Look at LO 4.").outOfScope, false);

  const stripper = createOutOfScopeStripper();
  assert.equal(stripper.push("[[OF"), "");
  assert.equal(stripper.push("F]]\nLook at LO 4."), "Look at LO 4.");
  assert.equal(stripper.outOfScope, true);
  assert.equal(SLY_OUT_OF_SCOPE_MARK.includes("_"), false);
  assert.equal(SLY_OUT_OF_SCOPE_MARK.includes("*"), false);

  const plain = createOutOfScopeStripper();
  assert.equal(plain.push("Look at LO 4."), "Look at LO 4.");
  assert.equal(plain.outOfScope, false);
});

test("emphasis stripping leaves question_id when another underscore is in the reply", () => {
  const raw = `${SLY_OUT_OF_SCOPE_MARK} A _hint_ here. {"card": "question", "question_id": "lo_5"}`;
  const stripped = stripEmphasisMarkers(raw);
  assert.equal(
    stripped,
    `${SLY_OUT_OF_SCOPE_MARK} A hint here. {"card": "question", "question_id": "lo_5"}`,
  );
  const fenced =
    'A _hint_.\n```json\n{"card": "question", "question_id": "lo_5"}\n```';
  assert.equal(
    stripEmphasisMarkers(fenced),
    'A hint.\n```json\n{"card": "question", "question_id": "lo_5"}\n```',
  );
  const split = splitOutOfScope(stripped);
  assert.equal(split.outOfScope, true);
  assert.equal(
    split.text,
    'A hint here. {"card": "question", "question_id": "lo_5"}',
  );
});

test("the coach route strips the off-scope mark before delivery", () => {
  const route = readFileSync(
    join(process.cwd(), "src/app/api/tutor/chat/route.ts"),
    "utf8",
  );
  const guardAt = route.indexOf("guardWhyWrongModelText(");
  const splitAt = route.indexOf("splitOutOfScope(modelText)");
  const deliveryAt = route.indexOf("coachReplyDelivery(");
  assert.ok(guardAt > 0 && splitAt > guardAt && deliveryAt > splitAt);
  assert.match(route, /modelText: unmarked\.text/);
  assert.match(route, /loNumber: cardLo/);
  assert.match(route, /cardCourseId/);
  const after = route.indexOf("splitOutOfScope(fullContent)");
  assert.equal(after, -1);
});

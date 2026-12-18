import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeTutorHistory,
  pageHelpCanSend,
} from "../src/lib/sly/tutor-history.ts";

const ready = {
  active: true,
  expanded: true,
  chatLocked: false,
  launched: true,
  nonce: 4,
  alreadySentNonce: null,
  historyStatus: "settled",
};

test("late history keeps pending and streaming messages", () => {
  const history = [
    { id: "saved-user", role: "user", content: "Yesterday" },
    { id: "saved-sly", role: "assistant", content: "Old answer" },
  ];
  const current = [
    { id: "saved-user", role: "user", content: "Yesterday" },
    { id: "saved-sly", role: "assistant", content: "Old answer" },
    { id: "pending-user-20", role: "user", content: "Why was I wrong?" },
    {
      id: "pending-assistant-20",
      role: "assistant",
      content: "The stem is about risk",
    },
  ];
  const merged = mergeTutorHistory(history, current);
  assert.deepEqual(
    merged.map((message) => message.id),
    [
      "saved-user",
      "saved-sly",
      "pending-user-20",
      "pending-assistant-20",
    ],
  );
  assert.equal(merged[3].content, "The stem is about risk");
});

test("late history drops saved local rows and keeps an empty streaming reply", () => {
  const history = [
    { id: "saved-user", role: "user", content: "Why was I wrong?" },
  ];
  const current = [
    { id: "old-local", role: "assistant", content: "yesterday" },
    { id: "pending-user-9", role: "user", content: "Why was I wrong?" },
    { id: "pending-assistant-9", role: "assistant", content: "" },
  ];
  const merged = mergeTutorHistory(history, current);
  assert.deepEqual(
    merged.map((message) => message.id),
    ["saved-user", "pending-user-9", "pending-assistant-9"],
  );
  assert.equal(merged[2].content, "");
});

test("empty history still keeps the live turn", () => {
  const current = [
    { id: "pending-user-1", role: "user", content: "Hi" },
    { id: "pending-assistant-1", role: "assistant", content: "" },
  ];
  assert.deepEqual(mergeTutorHistory([], current), current);
});

test("page help does not send before history settles", () => {
  assert.equal(pageHelpCanSend({ ...ready, historyStatus: "idle" }), false);
  assert.equal(
    pageHelpCanSend({ ...ready, historyStatus: "loading" }),
    false,
  );
});

test("page help sends after history settles", () => {
  assert.equal(pageHelpCanSend(ready), true);
});

test("page help sends after a failed history load", () => {
  assert.equal(pageHelpCanSend({ ...ready, historyStatus: "failed" }), true);
});

test("page help sends once for a tap", () => {
  assert.equal(pageHelpCanSend({ ...ready, alreadySentNonce: 4 }), false);
});

test("page help stays quiet when the panel is shut, locked, or not launched", () => {
  assert.equal(pageHelpCanSend({ ...ready, expanded: false }), false);
  assert.equal(pageHelpCanSend({ ...ready, chatLocked: true }), false);
  assert.equal(pageHelpCanSend({ ...ready, active: false }), false);
  assert.equal(pageHelpCanSend({ ...ready, launched: false }), false);
});

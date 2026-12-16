import assert from "node:assert/strict";
import test from "node:test";
import {
  branchNameForIssue,
  hasLabel,
  isPaused,
  pickHighestPriority,
  withoutLabel,
} from "../scripts/agent-runner.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("branchNameForIssue uses v4/<id>", () => {
  assert.equal(branchNameForIssue("LIC-237"), "v4/LIC-237");
});

test("pickHighestPriority prefers Urgent (1) over High (2)", () => {
  const pick = pickHighestPriority([
    { identifier: "LIC-2", priority: 2 },
    { identifier: "LIC-1", priority: 1 },
    { identifier: "LIC-3", priority: 3 },
  ]);
  assert.equal(pick.identifier, "LIC-1");
});

test("pickHighestPriority treats null priority as lowest", () => {
  const pick = pickHighestPriority([
    { identifier: "LIC-B", priority: null },
    { identifier: "LIC-A", priority: 4 },
  ]);
  assert.equal(pick.identifier, "LIC-A");
});

test("hasLabel / withoutLabel", () => {
  const issue = {
    labels: {
      nodes: [{ name: "grok-ready" }, { name: "Bug" }],
    },
  };
  assert.equal(hasLabel(issue, "grok-ready"), true);
  assert.equal(hasLabel(issue, "needs-sim"), false);
  assert.deepEqual(
    withoutLabel(issue, "grok-ready").map((l) => l.name),
    ["Bug"],
  );
});

test("isPaused detects pause file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lic-runner-"));
  const pause = path.join(dir, "paused");
  assert.equal(isPaused(pause), false);
  fs.writeFileSync(pause, "");
  assert.equal(isPaused(pause), true);
});

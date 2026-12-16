import assert from "node:assert/strict";
import test from "node:test";
import {
  branchNameForIssue,
  buildPrompt,
  deployFailureRollback,
  deployWorktreePath,
  filterSafeBuildEnvLines,
  hasLabel,
  isPaused,
  isSafeBuildEnvKey,
  pickHighestPriority,
  prepareBuildOnlyEnv,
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

test("buildPrompt forbids database writes and allows migration files only", () => {
  const prompt = buildPrompt(
    { identifier: "LIC-999" },
    "v4/LIC-999",
    "/tmp/wt",
  );
  assert.match(prompt, /Do not apply migrations/);
  assert.match(prompt, /supabase db push/);
  assert.match(prompt, /Write migration files only/);
});

test("isSafeBuildEnvKey allows only NEXT_PUBLIC_", () => {
  assert.equal(isSafeBuildEnvKey("NEXT_PUBLIC_SITE_URL"), true);
  assert.equal(isSafeBuildEnvKey("SUPABASE_SERVICE_ROLE_KEY"), false);
  assert.equal(isSafeBuildEnvKey("STRIPE_SECRET_KEY"), false);
  assert.equal(isSafeBuildEnvKey("GEMINI_API_KEY"), false);
});

test("filterSafeBuildEnvLines drops secrets", () => {
  const lines = filterSafeBuildEnvLines(`
# comment
NEXT_PUBLIC_SITE_URL=https://example.com
SUPABASE_SERVICE_ROLE_KEY=secret
STRIPE_SECRET_KEY=sk_live
NEXT_PUBLIC_POSTHOG_KEY=phc_x
`);
  assert.deepEqual(lines, [
    "NEXT_PUBLIC_SITE_URL=https://example.com",
    "NEXT_PUBLIC_POSTHOG_KEY=phc_x",
  ]);
});

test("prepareBuildOnlyEnv strips secrets and replaces a leaked .env.local", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "lic-runner-root-"));
  const wt = fs.mkdtempSync(path.join(os.tmpdir(), "lic-runner-wt-"));
  fs.writeFileSync(
    path.join(root, ".env.local"),
    "NEXT_PUBLIC_SITE_URL=https://ok\nSUPABASE_SERVICE_ROLE_KEY=nope\n",
  );
  fs.writeFileSync(
    path.join(wt, ".env.local"),
    "STRIPE_SECRET_KEY=should-be-removed\n",
  );
  const result = prepareBuildOnlyEnv(root, wt);
  assert.equal(result.wrote, true);
  assert.deepEqual(result.keys, ["NEXT_PUBLIC_SITE_URL"]);
  const written = fs.readFileSync(path.join(wt, ".env.local"), "utf8");
  assert.match(written, /NEXT_PUBLIC_SITE_URL=https:\/\/ok/);
  assert.doesNotMatch(written, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(written, /STRIPE_SECRET_KEY/);
});

test("deployWorktreePath is under the runner state dir, not the repo", () => {
  const state = "/Users/sim/.lic-runner";
  const p = deployWorktreePath(state);
  assert.equal(p, "/Users/sim/.lic-runner/deploy");
  assert.ok(!p.includes("Projects/Learn-in-Curve"));
  assert.ok(p.endsWith(`${path.sep}deploy`) || p.endsWith("/deploy"));
});

test("deployFailureRollback hard-resets after a completed merge", () => {
  const plan = deployFailureRollback({
    preMergeSha: "aaa111",
    headSha: "bbb222",
    mergeInProgress: false,
  });
  assert.deepEqual(plan, { action: "reset-hard", resetTo: "aaa111" });
});

test("deployFailureRollback aborts while merge is in progress", () => {
  const plan = deployFailureRollback({
    preMergeSha: "aaa111",
    headSha: "aaa111",
    mergeInProgress: true,
  });
  assert.deepEqual(plan, { action: "merge-abort", resetTo: null });
});

test("deployFailureRollback is a no-op when HEAD already matches", () => {
  const plan = deployFailureRollback({
    preMergeSha: "aaa111",
    headSha: "aaa111",
    mergeInProgress: false,
  });
  assert.deepEqual(plan, { action: "none", resetTo: null });
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  applyAdditiveMigrations,
  branchNameForIssue,
  buildPrompt,
  clashRoundsSoFar,
  deployFailureRollback,
  deployWorktreePath,
  filterSafeBuildEnvLines,
  formatRebaseClashComment,
  hasLabel,
  isPaused,
  isSafeBuildEnvKey,
  migrationFileIdentity,
  migrationNeedsSimComment,
  parseMigrationNameStatus,
  pickHighestPriority,
  planMainCheckoutFastForward,
  planMigrationDeploy,
  planRebaseClash,
  prepareBuildOnlyEnv,
  REBASE_CLASH_NOTE,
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

test("buildPrompt asks an existing branch to rebase and keep both sides", () => {
  const prompt = buildPrompt(
    { identifier: "LIC-999" },
    "v4/LIC-999",
    "/tmp/wt",
    { existingBranch: true },
  );
  assert.match(prompt, /First rebase it onto origin\/master/);
  assert.match(prompt, /keeping both sides of any clash/);
  assert.match(prompt, /before doing the fix list/);
});

test("simulated rebase clash sets grok-ready, not needs-sim, for rounds 1 to 3", () => {
  const comments = [];
  for (let round = 1; round <= 3; round += 1) {
    const plan = planRebaseClash({
      priorRounds: clashRoundsSoFar(comments),
      conflictFiles: ["src/app/page.tsx"],
    });
    assert.equal(plan.round, round);
    assert.equal(plan.action, "grok-ready");
    assert.deepEqual(plan.add, ["grok-ready"]);
    assert.equal(plan.add.includes("needs-sim"), false);
    const comment = formatRebaseClashComment({
      branch: "v4/LIC-1",
      plan,
    });
    assert.match(comment, new RegExp(REBASE_CLASH_NOTE));
    assert.match(comment, /grok-ready/);
    assert.equal(comment.includes("needs-sim"), false);
    comments.push(comment);
  }
  assert.equal(clashRoundsSoFar(comments), 3);
  const fourth = planRebaseClash({
    priorRounds: clashRoundsSoFar(comments),
    conflictFiles: ["src/app/page.tsx"],
  });
  assert.equal(fourth.action, "needs-sim");
  assert.deepEqual(fourth.add, ["needs-sim"]);
});

test("SUPABASE_DB_URL unset stops a migration ticket and leaves other deploys alone", () => {
  const blocked = planMigrationDeploy({
    addedFiles: ["20261216220000_v4_study_settings.sql"],
    blockedFiles: [],
    guardFailures: [],
    dbUrl: "",
  });
  assert.equal(blocked.action, "needs-sim");
  const comment = migrationNeedsSimComment(blocked.comment);
  assert.match(comment, /SUPABASE_DB_URL not set/);
  assert.match(comment, /needs-sim/);

  const clear = planMigrationDeploy({
    addedFiles: [],
    blockedFiles: [],
    guardFailures: [],
    dbUrl: "",
  });
  assert.equal(clear.action, "proceed");

  const guarded = planMigrationDeploy({
    addedFiles: ["x.sql"],
    blockedFiles: [],
    guardFailures: [{ file: "x.sql", reason: "drop table is not allowed" }],
    dbUrl: "postgres://example",
  });
  assert.equal(guarded.action, "needs-sim");
  assert.match(guarded.comment, /drop table is not allowed/);
  assert.equal(guarded.comment.includes("SUPABASE_DB_URL"), false);
});

test("parseMigrationNameStatus keeps new files and blocks edits", () => {
  const parsed = parseMigrationNameStatus(
    [
      "A\tsupabase/migrations/20261216221000_sly_foundation.sql",
      "M\tsupabase/migrations/20260714140000_profiles.sql",
    ].join("\n"),
  );
  assert.deepEqual(parsed.added, [
    "supabase/migrations/20261216221000_sly_foundation.sql",
  ]);
  assert.equal(parsed.blocked.length, 1);
  const id = migrationFileIdentity(parsed.added[0]);
  assert.equal(id.version, "20261216221000");
  assert.equal(id.name, "sly_foundation");
});

test("main checkout fast-forward only when on master and clean", () => {
  assert.equal(
    planMainCheckoutFastForward({
      branch: "master",
      dirty: false,
      checkoutExists: true,
    }).action,
    "ff-only",
  );
  assert.equal(
    planMainCheckoutFastForward({
      branch: "v4/LIC-1",
      dirty: false,
      checkoutExists: true,
    }).action,
    "skip",
  );
  assert.equal(
    planMainCheckoutFastForward({
      branch: "master",
      dirty: true,
      checkoutExists: true,
    }).action,
    "skip",
  );
});

test("applyAdditiveMigrations rolls back when a statement fails", async () => {
  const calls = [];
  const client = {
    async query(sql) {
      const text = String(sql);
      calls.push(text);
      if (text.startsWith("create table")) throw new Error("boom");
      return { rows: [], rowCount: 0 };
    },
    async end() {
      calls.push("end");
    },
  };
  await assert.rejects(
    () =>
      applyAdditiveMigrations({
        dbUrl: "postgres://example",
        files: [
          {
            version: "20261217000000",
            name: "example",
            filename: "20261217000000_example.sql",
            sql: "create table if not exists public.example (id int);",
          },
        ],
        connect: async () => client,
      }),
    /rolled back/,
  );
  assert.equal(calls.includes("begin"), true);
  assert.equal(calls.includes("rollback"), true);
  assert.equal(calls.includes("commit"), false);
  assert.equal(calls.join("\n").includes("postgres://example"), false);
});

test("applyAdditiveMigrations commits and records schema_migrations", async () => {
  const calls = [];
  const client = {
    async query(sql, params) {
      const text = String(sql);
      calls.push({ text, params });
      if (text.includes("information_schema.columns")) {
        return {
          rows: [
            { column_name: "version" },
            { column_name: "name" },
            { column_name: "statements" },
          ],
          rowCount: 3,
        };
      }
      return { rows: [], rowCount: 0 };
    },
    async end() {},
  };
  const result = await applyAdditiveMigrations({
    dbUrl: "postgres://example",
    files: [
      {
        version: "20261217000000",
        name: "example",
        filename: "20261217000000_example.sql",
        sql: "create table if not exists public.example (id int);",
      },
    ],
    connect: async () => client,
  });
  assert.deepEqual(result.applied, ["20261217000000_example.sql"]);
  assert.equal(
    calls.some((call) => call.text === "commit"),
    true,
  );
  const insert = calls.find((call) =>
    call.text.includes("insert into supabase_migrations.schema_migrations"),
  );
  assert.ok(insert);
  assert.equal(insert.params[0], "20261217000000");
  assert.equal(insert.params[1], "example");
});

test("applyAdditiveMigrations refuses a function that already exists", async () => {
  const calls = [];
  const client = {
    async query(sql) {
      calls.push(String(sql));
      if (String(sql).includes("pg_proc")) return { rows: [{}], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
    async end() {},
  };
  await assert.rejects(
    () =>
      applyAdditiveMigrations({
        dbUrl: "postgres://example",
        files: [
          {
            version: "20261217000001",
            name: "fn",
            filename: "20261217000001_fn.sql",
            sql: "create or replace function public.old_fn() returns void language sql as $$select 1$$;",
          },
        ],
        connect: async () => client,
      }),
    /already exists/,
  );
  assert.equal(calls.includes("commit"), false);
});

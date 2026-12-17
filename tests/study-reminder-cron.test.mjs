import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_STUDY_REMINDER_CRON_URL,
  studyReminderCronTarget,
  triggerStudyReminderCron,
} from "../scripts/cron-study-reminders.mjs";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");

test("cron target posts to the live app and adds dry=1 without leaking the secret", () => {
  const plain = studyReminderCronTarget({});
  assert.equal(plain.href, DEFAULT_STUDY_REMINDER_CRON_URL);
  assert.equal(plain.hostname, "www.learnincurve.com");

  const dry = studyReminderCronTarget({ STUDY_REMINDERS_DRY_RUN: "1" });
  assert.equal(dry.searchParams.get("dry"), "1");
  assert.equal(dry.pathname, "/api/cron/study-reminders");

  assert.throws(
    () =>
      studyReminderCronTarget({
        STUDY_REMINDERS_CRON_URL: "http://example.com/api/cron/study-reminders",
      }),
    /https/,
  );
});

test("the cron trigger posts the bearer secret and does not call fetch without one", async () => {
  let called = false;
  const missing = await triggerStudyReminderCron(
    { STUDY_REMINDERS_CRON_SECRET: "   " },
    async () => {
      called = true;
      throw new Error("fetch");
    },
  );
  assert.equal(missing.ok, false);
  assert.equal(called, false);
  assert.match(missing.error, /STUDY_REMINDERS_CRON_SECRET/);

  const secret = "cron-secret-for-test";
  let seen;
  const result = await triggerStudyReminderCron(
    {
      STUDY_REMINDERS_CRON_SECRET: secret,
      STUDY_REMINDERS_DRY_RUN: "1",
    },
    async (url, init) => {
      seen = {
        href: String(url),
        method: init.method,
        authorization: init.headers.Authorization,
        redirect: init.redirect,
      };
      return {
        status: 200,
        json: async () => ({
          ok: true,
          mode: "test",
          considered: 1,
          sent: 0,
          skipped: 1,
          dryRun: true,
        }),
      };
    },
  );

  assert.equal(result.ok, true);
  assert.equal(result.summary.mode, "test");
  assert.equal(result.summary.sent, 0);
  assert.equal(result.summary.skipped, 1);
  assert.equal(seen.method, "POST");
  assert.equal(seen.redirect, "manual");
  assert.equal(seen.authorization, `Bearer ${secret}`);
  assert.equal(seen.href.includes(secret), false);
  assert.match(seen.href, /dry=1/);
});

test("a non-2xx cron response does not count as sent", async () => {
  const result = await triggerStudyReminderCron(
    { STUDY_REMINDERS_CRON_SECRET: "cron-secret-for-test" },
    async () => ({ status: 401, json: async () => ({ ok: false }) }),
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 401);
  assert.equal(result.summary, null);
});

test("railway.cron.json is the hourly job and is not the web service config", () => {
  const config = JSON.parse(readFileSync(join(root, "railway.cron.json"), "utf8"));
  assert.equal(config.deploy.cronSchedule, "0 * * * *");
  assert.equal(config.deploy.startCommand, "node scripts/cron-study-reminders.mjs");
  assert.equal(config.deploy.restartPolicyType, "NEVER");
  assert.match(config.build.buildCommand, /process\.exit\(0\)/);

  const packed = JSON.stringify(config);
  assert.equal(packed.includes("Bearer"), false);
  assert.equal(packed.includes("SECRET"), false);
  assert.equal(existsSync(join(root, "railway.json")), false);
  assert.equal(existsSync(join(root, "railway.toml")), false);

  const script = readFileSync(join(root, "scripts/cron-study-reminders.mjs"), "utf8");
  assert.equal(script.includes("\u2014"), false);
  assert.equal(script.includes("\u2013"), false);
  assert.doesNotMatch(script, /Bearer [A-Za-z0-9_-]{8,}/);
  assert.match(script, /Authorization: `Bearer \$\{secret\}`/);
});

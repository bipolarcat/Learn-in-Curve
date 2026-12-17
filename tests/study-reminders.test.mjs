import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildReminderMessage,
  reminderBodyFromPlan,
  reminderCopyIssues,
} from "../src/lib/v4/study-reminder-copy.ts";
import {
  calendarDaysUntil,
  defaultReminderPrefs,
  dueReminderKinds,
  formatReminderTime,
  londonClock,
  planReminderDeliveries,
  reminderDryRunRequested,
  reminderRecipientAllowed,
  reminderSendMode,
  studyDayFromLookup,
} from "../src/lib/v4/study-reminders.ts";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");

function learner(overrides = {}) {
  return {
    ...defaultReminderPrefs(),
    examDate: "2027-03-15",
    sentClaims: [],
    ...overrides,
  };
}

test("London clock uses GMT in December and BST in July", () => {
  const winter = londonClock(new Date("2026-12-17T19:00:00.000Z"));
  assert.equal(winter.date, "2026-12-17");
  assert.equal(winter.minuteOfDay, 19 * 60);
  assert.equal(winter.isoWeekday, 4);

  const summer = londonClock(new Date("2026-07-16T18:00:00.000Z"));
  assert.equal(summer.date, "2026-07-16");
  assert.equal(summer.minuteOfDay, 19 * 60);
  assert.equal(summer.isoWeekday, 4);
});

test("calendar day count ignores the clock time", () => {
  assert.equal(calendarDaysUntil("2026-12-31", "2026-12-17"), 14);
  assert.equal(calendarDaysUntil("2026-12-18", "2026-12-17"), 1);
  assert.equal(calendarDaysUntil("2026-12-16", "2026-12-17"), -1);
  assert.equal(calendarDaysUntil(null, "2026-12-17"), null);
});

test("daily reminder waits for 7pm UK on a study day", () => {
  const before = dueReminderKinds(
    learner(),
    new Date("2026-12-17T18:59:00.000Z"),
  );
  assert.deepEqual(before, []);

  const atSeven = dueReminderKinds(
    learner(),
    new Date("2026-12-17T19:00:00.000Z"),
  );
  assert.deepEqual(atSeven, ["daily"]);
});

test("a sent daily claim is not due again the same London day", () => {
  const due = dueReminderKinds(
    learner({ sentClaims: ["daily:2026-12-17"] }),
    new Date("2026-12-17T20:00:00.000Z"),
  );
  assert.deepEqual(due, []);
});

test("countdown is 14, 7 and 1 day before, including a rest day", () => {
  const saturday = new Date("2026-12-19T19:00:00.000Z");
  assert.equal(londonClock(saturday).isoWeekday, 6);

  const due = dueReminderKinds(
    learner({
      examDate: "2027-01-02",
      studyDay: false,
    }),
    saturday,
  );
  assert.deepEqual(due, ["countdown_14"]);
});

test("weekday mask skips weekend daily mail and still sends countdown_7 on Saturday", () => {
  const mask = 0b0111110;
  const saturday = new Date("2026-12-19T19:00:00.000Z");
  const sunday = new Date("2026-12-20T19:00:00.000Z");
  const saturdayClock = londonClock(saturday);
  const sundayClock = londonClock(sunday);
  assert.equal(saturdayClock.isoWeekday, 6);
  assert.equal(sundayClock.isoWeekday, 7);

  for (const isoWeekday of [1, 2, 3, 4, 5]) {
    assert.equal(studyDayFromLookup({ failed: false, mask }, isoWeekday), true);
  }
  assert.equal(studyDayFromLookup({ failed: false, mask }, 6), false);
  assert.equal(studyDayFromLookup({ failed: false, mask }, 7), false);

  const saturdayDue = dueReminderKinds(
    learner({
      examDate: "2026-12-26",
      studyDay: studyDayFromLookup({ failed: false, mask }, saturdayClock.isoWeekday),
    }),
    saturday,
  );
  assert.deepEqual(saturdayDue, ["countdown_7"]);

  const sundayDue = dueReminderKinds(
    learner({
      studyDay: studyDayFromLookup({ failed: false, mask }, sundayClock.isoWeekday),
    }),
    sunday,
  );
  assert.deepEqual(sundayDue, []);

  assert.equal(studyDayFromLookup({ failed: true, mask: null }, 6), true);
  assert.equal(studyDayFromLookup({ failed: false, mask: null }, 6), true);
  const missingTable = dueReminderKinds(
    learner({
      examDate: "2026-12-26",
      studyDay: studyDayFromLookup({ failed: true, mask: null }, saturdayClock.isoWeekday),
    }),
    saturday,
  );
  assert.deepEqual(missingTable, ["daily", "countdown_7"]);
});

test("7 and 1 day countdowns use the exam date as the claim", () => {
  const week = dueReminderKinds(
    learner({ examDate: "2026-12-24" }),
    new Date("2026-12-17T19:00:00.000Z"),
  );
  assert.deepEqual(week, ["daily", "countdown_7"]);

  const again = dueReminderKinds(
    learner({
      examDate: "2026-12-24",
      sentClaims: ["daily:2026-12-17", "countdown_7:2026-12-24"],
    }),
    new Date("2026-12-17T21:00:00.000Z"),
  );
  assert.deepEqual(again, []);

  const tomorrow = dueReminderKinds(
    learner({ examDate: "2026-12-18", studyDay: false }),
    new Date("2026-12-17T19:00:00.000Z"),
  );
  assert.deepEqual(tomorrow, ["countdown_1"]);
});

test("no exam date, opted out, or a past exam sends nothing", () => {
  const now = new Date("2026-12-17T19:00:00.000Z");
  assert.deepEqual(dueReminderKinds(learner({ examDate: null }), now), []);
  assert.deepEqual(dueReminderKinds(learner({ enabled: false }), now), []);
  assert.deepEqual(
    dueReminderKinds(learner({ examDate: "2026-12-16" }), now),
    [],
  );
});

test("BST 7pm is 18:00 UTC", () => {
  const due = dueReminderKinds(
    learner({ examDate: "2026-07-30" }),
    new Date("2026-07-16T17:59:00.000Z"),
  );
  assert.deepEqual(due, []);
  const onTime = dueReminderKinds(
    learner({ examDate: "2026-07-30" }),
    new Date("2026-07-16T18:00:00.000Z"),
  );
  assert.deepEqual(onTime, ["daily", "countdown_14"]);
});

test("send mode is test-only and allowlist-only", () => {
  assert.equal(reminderSendMode(undefined), "off");
  assert.equal(reminderSendMode("live"), "off");
  assert.equal(reminderSendMode("on"), "off");
  assert.equal(reminderSendMode(" test "), "test");

  const env = {
    STUDY_REMINDERS_SEND: "test",
    V4_APP_USER_IDS: "user-a, user-b",
  };
  assert.equal(reminderRecipientAllowed("user-a", env), true);
  assert.equal(reminderRecipientAllowed("user-c", env), false);
  assert.equal(
    reminderRecipientAllowed("user-a", { ...env, STUDY_REMINDERS_SEND: "live" }),
    false,
  );
  assert.equal(
    reminderRecipientAllowed("user-a", {
      STUDY_REMINDERS_SEND: "test",
      V4_APP_USER_IDS: "",
    }),
    false,
  );
});

test("off mode never plans a send, and test mode only includes the users it is given", () => {
  const dueUser = learner({ userId: "user-a" });
  const other = learner({ userId: "user-c" });
  const now = new Date("2026-12-17T19:00:00.000Z");

  const onlyAllowlisted = planReminderDeliveries({
    dryRun: false,
    now,
    users: [dueUser],
  });
  assert.deepEqual(
    onlyAllowlisted.deliveries.map((row) => row.userId),
    ["user-a"],
  );
  assert.equal(
    onlyAllowlisted.deliveries.some((row) => row.userId === other.userId),
    false,
  );
  assert.equal(onlyAllowlisted.skipped, 0);
  assert.equal(onlyAllowlisted.deliveries[0].kind, "daily");
  assert.equal(onlyAllowlisted.deliveries[0].sendKey, "2026-12-17");

  const job = readFileSync(
    join(root, "src/lib/v4/run-study-reminders.ts"),
    "utf8",
  );
  const modeGate = job.indexOf('if (mode !== "test")');
  const client = job.indexOf("createServiceClient()");
  assert.ok(modeGate > 0 && modeGate < client);
  assert.match(job, /parseUserIdList\(env\.V4_APP_USER_IDS\)/);
  assert.match(job, /V4_APP_USER_IDS/);
});

test("dry run lists who is due and produces no deliveries", () => {
  const now = new Date("2026-12-17T19:00:00.000Z");
  const planned = planReminderDeliveries({
    dryRun: true,
    now,
    users: [learner({ userId: "user-a" })],
  });
  assert.deepEqual(planned.due, [{ userId: "user-a", kinds: ["daily"] }]);
  assert.deepEqual(planned.deliveries, []);
  assert.equal(planned.skipped, 1);

  const job = readFileSync(
    join(root, "src/lib/v4/run-study-reminders.ts"),
    "utf8",
  );
  const dryGate = job.indexOf("if (dryRun)");
  const sendAt = job.indexOf("const ok = await sendEmail");
  assert.ok(dryGate > 0 && dryGate < sendAt);
});

test("a second run the same London day does not plan the same email", () => {
  const now = new Date("2026-12-17T19:00:00.000Z");
  const again = new Date("2026-12-17T19:40:00.000Z");
  const first = planReminderDeliveries({
    dryRun: false,
    now,
    users: [learner({ userId: "user-a" })],
  });
  const second = planReminderDeliveries({
    dryRun: false,
    now: again,
    users: [
      learner({
        userId: "user-a",
        sentClaims: ["daily:2026-12-17"],
      }),
    ],
  });
  assert.equal(first.deliveries.length, 1);
  assert.deepEqual(second.deliveries, []);
  assert.deepEqual(second.due, []);
  assert.equal(second.skipped, 0);

  const job = readFileSync(
    join(root, "src/lib/v4/run-study-reminders.ts"),
    "utf8",
  );
  const claimAt = job.indexOf("const claimed = await claimSend");
  const sendAt = job.indexOf("const ok = await sendEmail");
  assert.ok(claimAt > 0 && claimAt < sendAt);
  assert.match(job, /study_reminder_sends/);
  assert.match(job, /23505/);
});

test("dry run is an env flag or a query flag, and still needs the secret at the route", () => {
  const params = new URLSearchParams();
  assert.equal(reminderDryRunRequested(params, undefined), false);
  assert.equal(reminderDryRunRequested(params, "1"), true);
  assert.equal(reminderDryRunRequested(params, "0"), false);
  assert.equal(reminderDryRunRequested(new URLSearchParams("dry=1"), undefined), true);
  assert.equal(reminderDryRunRequested(new URLSearchParams("dryRun=1"), undefined), true);

  const route = readFileSync(
    join(root, "src/app/api/cron/study-reminders/route.ts"),
    "utf8",
  );
  assert.match(route, /cronSecretMatches/);
  assert.match(route, /status: 401/);
  assert.match(route, /reminderDryRunRequested/);
});

test("default time label is 7:00 pm", () => {
  assert.equal(formatReminderTime(19 * 60), "7:00 pm");
  assert.equal(formatReminderTime(0), "12:00 am");
  assert.equal(formatReminderTime(12 * 60), "12:00 pm");
});

test("plan copy skips locked and pricing rows", () => {
  const body = reminderBodyFromPlan(
    [
      { rule: "weakest_lo", minutes: 10, loNumber: 4, title: "Work on LO 4" },
      {
        rule: "next_on_pace",
        minutes: 10,
        loNumber: null,
        blurred: true,
        title: "Next on your plan",
      },
      { rule: "unlock", minutes: 0, loNumber: null, title: "Unlock your full plan" },
    ],
    "pmq",
  );
  assert.deepEqual(body, { planMinutes: 10, nextLabel: "LO 4" });
  assert.deepEqual(reminderCopyIssues(`${body.nextLabel} ${body.planMinutes}`), []);
});

test("built messages stay free of promotional wording and include the off link", () => {
  for (const kind of ["daily", "countdown_14"]) {
    const message = buildReminderMessage({
      kind,
      days: kind === "daily" ? 20 : 14,
      planMinutes: 20,
      nextLabel: "LO 4",
      firstName: "Sam <script>",
      origin: "https://learnincurve.com",
      token: "abc_def-123",
    });
    assert.equal(reminderCopyIssues(`${message.subject}\n${message.text}\n${message.html}`).length, 0);
    assert.match(message.html, /Sam &lt;script&gt;/);
    assert.match(message.html, /href="https:\/\/learnincurve.com\/reminders\/off\?token=abc_def-123"/);
    assert.doesNotMatch(message.html, /\{\{/);
    assert.match(message.text, /Turn these emails off/);
    if (kind === "daily") assert.match(message.subject, /Today's revision: 20 minutes/);
    if (kind === "countdown_14") assert.equal(message.subject, "Your exam is in 14 days");
  }
});

test("templates sit next to the auth templates and name the off link", () => {
  for (const file of ["study-reminder.html", "exam-countdown.html"]) {
    const html = readFileSync(join(root, "supabase/templates", file), "utf8");
    assert.match(html, /\{\{off_url\}\}/);
    assert.match(html, /\{\{dashboard_url\}\}/);
    assert.deepEqual(reminderCopyIssues(html), []);
    assert.equal(html.includes("\u2014"), false);
    assert.equal(html.includes("\u2013"), false);
  }
});

test("opening the off link only looks up the token", () => {
  const page = readFileSync(
    join(root, "src/app/(site)/reminders/off/page.tsx"),
    "utf8",
  );
  const action = readFileSync(
    join(root, "src/lib/v4/study-reminder-actions.ts"),
    "utf8",
  );
  assert.equal(page.includes(".update("), false);
  assert.equal(page.includes(".insert("), false);
  assert.equal(page.includes(".delete("), false);
  assert.equal(page.includes(".upsert("), false);
  assert.match(page, /\.from\("study_reminder_prefs"\)/);
  assert.match(page, /\.select\("enabled"\)/);
  assert.match(page, /unsubscribe_token/);
  assert.match(page, /turnOffStudyRemindersByToken/);
  assert.match(page, /<form /);
  assert.match(page, /Turn off study reminders/);
  assert.match(page, />\s*Turn off\s*</);
  assert.match(action, /export async function turnOffStudyRemindersByToken/);
  assert.match(action, /createServiceClient/);
  assert.match(action, /\.eq\("unsubscribe_token", cleaned\)/);
  assert.match(action, /enabled: false/);
});

test("the job reads study_day_mask and treats a missing table as every day", () => {
  const source = readFileSync(
    join(root, "src/lib/v4/run-study-reminders.ts"),
    "utf8",
  );
  const migration = readFileSync(
    join(root, "supabase/migrations/20261217120000_study_reminders.sql"),
    "utf8",
  );
  assert.match(source, /learner_study_settings/);
  assert.match(source, /study_day_mask/);
  assert.match(source, /studyDayFromLookup/);
  assert.match(source, /study days unavailable/);
  assert.equal(source.includes("study_days"), false);
  assert.equal(migration.includes("study_days"), false);
  for (const file of [
    "src/lib/v4/study-reminders.ts",
    "src/lib/v4/study-reminder-prefs.ts",
    "src/lib/v4/study-reminder-snapshot.ts",
  ]) {
    const text = readFileSync(join(root, file), "utf8");
    assert.equal(text.includes("study_days"), false, file);
  }
});

test("the sender does not skip internal or test addresses", () => {
  const source = readFileSync(
    join(root, "src/lib/notify/send-study-reminder.ts"),
    "utf8",
  );
  assert.equal(source.includes("isInternalEmail"), false);
});

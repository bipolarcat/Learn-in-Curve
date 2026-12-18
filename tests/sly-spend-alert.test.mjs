import assert from "node:assert/strict";
import test from "node:test";
import {
  formatSpendGbp,
  londonDayRange,
  londonMidnight,
  planSlySpendAlert,
  sessionCount,
  slySpendAlertBody,
} from "../src/lib/sly/spend-alert.ts";
import { londonClock } from "../src/lib/v4/study-reminders.ts";

function isLondonMidnight(date) {
  const instant = londonMidnight(date);
  const clock = londonClock(instant);
  assert.equal(clock.date, date);
  assert.equal(clock.minuteOfDay, 0);
  return instant;
}

test("London midnight is UTC in winter and 23:00 UTC in summer", () => {
  const winter = isLondonMidnight("2026-01-15");
  assert.equal(winter.toISOString(), "2026-01-15T00:00:00.000Z");
  const summer = isLondonMidnight("2026-07-15");
  assert.equal(summer.toISOString(), "2026-07-14T23:00:00.000Z");
});

test("a London day range is half open and covers the clock change month", () => {
  const winter = londonDayRange(new Date("2026-01-15T12:00:00.000Z"));
  assert.equal(winter.date, "2026-01-15");
  assert.equal(winter.end.getTime() - winter.start.getTime(), 24 * 3_600_000);

  const summer = londonDayRange(new Date("2026-07-15T12:00:00.000Z"));
  assert.equal(summer.date, "2026-07-15");
  assert.equal(summer.start.toISOString(), "2026-07-14T23:00:00.000Z");
  assert.equal(summer.end.toISOString(), "2026-07-15T23:00:00.000Z");
});

test("over 50p sends, 50p exactly does not, and a sent day stays quiet", () => {
  const under = planSlySpendAlert({
    alreadySent: false,
    rows: [
      { userId: "a", sessionId: "s1", costGbp: 0.25 },
      { userId: "a", sessionId: null, costGbp: 0.25 },
    ],
  });
  assert.equal(under.send, false);
  assert.equal(under.reason, "none");

  const over = planSlySpendAlert({
    alreadySent: false,
    rows: [
      { userId: "b", sessionId: "s1", costGbp: 0.3 },
      { userId: "b", sessionId: "s1", costGbp: 0.1 },
      { userId: "b", sessionId: null, costGbp: 0.100001 },
      { userId: "c", sessionId: null, costGbp: 0.6 },
      { userId: "skip", sessionId: null, costGbp: 0 },
    ],
  });
  assert.equal(over.send, true);
  assert.equal(over.reason, "over");
  assert.deepEqual(
    over.learners.map((learner) => learner.userId),
    ["c", "b"],
  );
  const learnerB = over.learners.find((learner) => learner.userId === "b");
  assert.equal(learnerB.sessions, 2);
  assert.ok(learnerB.totalGbp > 0.5);

  const again = planSlySpendAlert({
    alreadySent: true,
    rows: [{ userId: "c", sessionId: null, costGbp: 0.6 }],
  });
  assert.equal(again.send, false);
  assert.equal(again.reason, "already_sent");
  assert.equal(again.learners.length, 1);
});

test("chat calls with no session id count as one session", () => {
  assert.equal(sessionCount([null, null, "s1", "s1"]), 2);
  assert.equal(sessionCount(["s1"]), 1);
});

test("the alert email names user ids and says no learner is emailed", () => {
  const body = slySpendAlertBody({
    date: "2026-12-18",
    learners: [{ userId: "user-1", sessions: 2, totalGbp: 0.5123 }],
  });
  assert.equal(body.subject, "Sly spend over 50p on 2026-12-18");
  assert.match(body.text, /User user-1/);
  assert.match(body.text, /Sessions 2/);
  assert.match(body.text, /Total £0\.5123/);
  assert.match(body.text, /No learner is emailed/);
  assert.equal(formatSpendGbp(0.5), "£0.5000");
  assert.equal(body.text.includes("\u2014"), false);
  assert.equal(body.text.includes("\u2013"), false);
});

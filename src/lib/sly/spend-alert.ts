/**
 * Who, if anyone, is over the daily Sly cost line (LIC-250).
 * Pure: no database and no email. London calendar day.
 */

import { SLY_DAILY_ALERT_GBP } from "@/lib/sly/cost-config";
import { londonClock, REMINDER_TIME_ZONE } from "@/lib/v4/study-reminders";

export type SpendRow = {
  userId: string;
  sessionId: string | null;
  costGbp: number;
};

export type SpendLearner = {
  userId: string;
  sessions: number;
  totalGbp: number;
};

export type SpendPlan =
  | { send: false; reason: "already_sent" | "none"; learners: SpendLearner[] }
  | { send: true; reason: "over"; learners: SpendLearner[] };

/** UTC instant of midnight at the start of a London calendar date (YYYY-MM-DD). */
export function londonMidnight(date: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return new Date(NaN);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const base = Date.UTC(year, month - 1, day, 0, 0, 0);
  for (let hour = -3; hour <= 3; hour += 1) {
    const candidate = new Date(base + hour * 3_600_000);
    const clock = londonClock(candidate);
    if (clock.date === date && clock.minuteOfDay === 0) return candidate;
  }
  return new Date(base);
}

export function nextLondonDate(date: string): string {
  const start = londonMidnight(date);
  const probe = new Date(start.getTime() + 26 * 3_600_000);
  return londonClock(probe).date;
}

/** Half-open range [start, end) for the London day that contains `now`. */
export function londonDayRange(now: Date): {
  date: string;
  start: Date;
  end: Date;
} {
  const date = londonClock(now).date;
  const start = londonMidnight(date);
  const end = londonMidnight(nextLondonDate(date));
  return { date, start, end };
}

export function sessionCount(sessionIds: readonly (string | null)[]): number {
  const ids = new Set<string>();
  let chat = false;
  for (const id of sessionIds) {
    if (id) ids.add(id);
    else chat = true;
  }
  return ids.size + (chat ? 1 : 0);
}

/**
 * Learners whose cost that day is over £0.50. A day that already sent
 * an alert sends nothing, even if the totals are still over.
 */
export function planSlySpendAlert(input: {
  rows: readonly SpendRow[];
  alreadySent: boolean;
  thresholdGbp?: number;
}): SpendPlan {
  const grouped = new Map<
    string,
    { sessionIds: (string | null)[]; total: number }
  >();
  for (const row of input.rows) {
    if (!row.userId) continue;
    if (!Number.isFinite(row.costGbp) || row.costGbp <= 0) continue;
    const current = grouped.get(row.userId) ?? { sessionIds: [], total: 0 };
    current.sessionIds.push(row.sessionId);
    current.total += row.costGbp;
    grouped.set(row.userId, current);
  }

  const threshold = input.thresholdGbp ?? SLY_DAILY_ALERT_GBP;
  const learners = [...grouped.entries()]
    .map(([userId, bucket]) => ({
      userId,
      sessions: sessionCount(bucket.sessionIds),
      totalGbp: Math.round(bucket.total * 1_000_000) / 1_000_000,
    }))
    .filter((learner) => learner.totalGbp > threshold)
    .sort((a, b) => b.totalGbp - a.totalGbp || a.userId.localeCompare(b.userId));

  if (input.alreadySent) {
    return { send: false, reason: "already_sent", learners };
  }
  if (learners.length === 0) {
    return { send: false, reason: "none", learners: [] };
  }
  return { send: true, reason: "over", learners };
}

export function formatSpendGbp(amount: number): string {
  return `£${amount.toFixed(4)}`;
}

/** Internal email. User ids, session counts and totals. No message text. */
export function slySpendAlertBody(input: {
  date: string;
  learners: readonly SpendLearner[];
}): { subject: string; text: string } {
  const lines = [
    `Sly model cost for ${input.date} (Europe/London) is over £0.50 for ${input.learners.length === 1 ? "this learner" : "these learners"}.`,
    "This is our cost. No learner is emailed.",
    "",
  ];
  for (const learner of input.learners) {
    lines.push(`User ${learner.userId}`);
    lines.push(`Sessions ${learner.sessions}`);
    lines.push(`Total ${formatSpendGbp(learner.totalGbp)}`);
    lines.push("");
  }
  return {
    subject: `Sly spend over 50p on ${input.date}`,
    text: lines.join("\n").trimEnd(),
  };
}

export const SLY_SPEND_TIME_ZONE = REMINDER_TIME_ZONE;

/** Supabase returns at most 1000 rows. Page until a short page. */
export const SLY_SPEND_PAGE_SIZE = 1000;

/**
 * Read every cost row for the day. `fetchPage` is given an inclusive
 * range and must use a stable order, or a later page can skip a learner.
 */
export async function collectSpendPages(
  fetchPage: (from: number, to: number) => Promise<readonly SpendRow[]>,
  pageSize = SLY_SPEND_PAGE_SIZE,
): Promise<SpendRow[]> {
  const rows: SpendRow[] = [];
  let from = 0;
  for (;;) {
    const page = await fetchPage(from, from + pageSize - 1);
    rows.push(...page);
    if (page.length < pageSize) return rows;
    from += pageSize;
  }
}

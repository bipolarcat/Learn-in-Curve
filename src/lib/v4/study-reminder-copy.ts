/**
 * Service-only copy for study reminders (LIC-240).
 * No offers, upgrades, prices, or product pitches. Ever.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReminderKind } from "@/lib/v4/study-reminders";

const BANNED =
  /\b(upgrade|offer|offers|price|prices|discount|checkout|sale|unlock|buy|premium|subscription)\b|£|ai pro/i;

export type ReminderPlanItem = {
  rule: string;
  minutes: number;
  loNumber: number | null;
  blurred?: boolean;
  title: string;
};

export type ReminderMessageFields = {
  greeting: string;
  examLine: string;
  planLine: string;
  nextLabel: string;
  dashboardUrl: string;
  offUrl: string;
};

const templateCache = new Map<string, string>();

export function reminderCopyIssues(text: string): string[] {
  const issues: string[] = [];
  if (BANNED.test(text)) issues.push("promotional wording");
  if (text.includes("\u2014") || text.includes("\u2013")) issues.push("dash");
  return issues;
}

export function escapeReminderHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function greetingLine(firstName: string | null | undefined): string {
  const clean = (firstName ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!clean) return "Hi,";
  return `Hi ${clean},`;
}

export function examDaysLine(days: number): string {
  if (days <= 0) return "Your exam is today.";
  if (days === 1) return "Your exam is in 1 day.";
  return `Your exam is in ${days} days.`;
}

export function planMinutesLine(minutes: number): string {
  const n = Math.max(0, Math.round(minutes));
  if (n <= 0) return "Today's plan is a short session.";
  if (n === 1) return "Today's plan is about 1 minute.";
  return `Today's plan is about ${n} minutes.`;
}

export function reminderSubject(
  kind: ReminderKind,
  days: number,
  minutes: number,
): string {
  if (kind === "daily") {
    const n = Math.max(0, Math.round(minutes));
    if (n <= 0) return "Today's revision";
    return `Today's revision: ${n} minutes`;
  }
  if (days === 1) return "Your exam is in 1 day";
  return `Your exam is in ${days} days`;
}

/**
 * Minutes and the next step from today's plan.
 * Skips locked and pricing rows so the email stays a service message.
 */
export function reminderBodyFromPlan(
  items: readonly ReminderPlanItem[],
  course: "pmq" | "pfq",
): { planMinutes: number; nextLabel: string } {
  const real = items.filter((item) => !item.blurred && item.rule !== "unlock");
  const planMinutes = real.reduce((sum, item) => sum + item.minutes, 0);
  const withLo = real.find((item) => item.loNumber != null);
  if (withLo?.loNumber != null) {
    const nextLabel =
      course === "pfq" ? `Objective ${withLo.loNumber}` : `LO ${withLo.loNumber}`;
    return { planMinutes, nextLabel };
  }
  return {
    planMinutes,
    nextLabel: real[0]?.title ?? "your next study step",
  };
}

export function readReminderTemplate(kind: ReminderKind): string {
  const file = kind === "daily" ? "study-reminder.html" : "exam-countdown.html";
  const cached = templateCache.get(file);
  if (cached) return cached;
  const html = readFileSync(
    join(process.cwd(), "supabase", "templates", file),
    "utf8",
  );
  templateCache.set(file, html);
  return html;
}

export function fillReminderTemplate(
  html: string,
  fields: ReminderMessageFields,
): string {
  const values: Record<string, string> = {
    greeting: fields.greeting,
    exam_line: fields.examLine,
    plan_line: fields.planLine,
    next_label: fields.nextLabel,
    dashboard_url: fields.dashboardUrl,
    off_url: fields.offUrl,
  };
  const filled = html.replace(/\{\{([a-z_]+)\}\}/g, (match, key: string) => {
    if (!(key in values)) return match;
    return escapeReminderHtml(values[key] ?? "");
  });
  if (filled.includes("{{")) {
    throw new Error("Study reminder template has an unfilled placeholder");
  }
  return filled;
}

export function reminderText(fields: ReminderMessageFields): string {
  return [
    fields.greeting,
    "",
    fields.examLine,
    "",
    `${fields.planLine} Next up: ${fields.nextLabel}.`,
    "",
    `Open your dashboard: ${fields.dashboardUrl}`,
    "",
    "You're getting this because you set an exam date on Learn in Curve.",
    `Turn these emails off: ${fields.offUrl}`,
  ].join("\n");
}

export function buildReminderMessage(input: {
  kind: ReminderKind;
  days: number;
  planMinutes: number;
  nextLabel: string;
  firstName: string | null;
  origin: string;
  token: string;
}): { subject: string; html: string; text: string } {
  const origin = input.origin.replace(/\/+$/, "");
  const fields: ReminderMessageFields = {
    greeting: greetingLine(input.firstName),
    examLine: examDaysLine(input.days),
    planLine: planMinutesLine(input.planMinutes),
    nextLabel: input.nextLabel,
    dashboardUrl: `${origin}/dashboard`,
    offUrl: `${origin}/reminders/off?token=${encodeURIComponent(input.token)}`,
  };
  const subject = reminderSubject(input.kind, input.days, input.planMinutes);
  const html = fillReminderTemplate(readReminderTemplate(input.kind), fields);
  const text = reminderText(fields);
  const issues = reminderCopyIssues(`${subject}\n${text}\n${html}`);
  if (issues.length > 0) {
    throw new Error(`Study reminder copy blocked: ${issues.join(", ")}`);
  }
  return { subject, html, text };
}

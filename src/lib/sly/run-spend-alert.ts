/**
 * Daily Sly spend check (LIC-250).
 * Reads sly_call_costs for the London day, emails Sim if anyone is over
 * £0.50, and records the day so a second run sends nothing.
 */

import { createServiceClient } from "@/lib/supabase/admin";
import { sendSlySpendAlertEmail } from "@/lib/notify/send-sly-spend-alert";
import {
  collectSpendPages,
  londonDayRange,
  planSlySpendAlert,
  SLY_SPEND_PAGE_SIZE,
  type SpendRow,
} from "@/lib/sly/spend-alert";

export type SlySpendRun = {
  ok: boolean;
  date: string;
  sent: boolean;
  reason: "already_sent" | "none" | "over" | "email_failed" | "config";
  learners: number;
  dryRun: boolean;
  error?: string;
};

function alertEmail(): string {
  return (process.env.SLY_SPEND_ALERT_EMAIL ?? "").trim();
}

async function loadDaySpendRows(
  admin: ReturnType<typeof createServiceClient>,
  range: { start: Date; end: Date },
): Promise<SpendRow[]> {
  return collectSpendPages(async (from, to) => {
    const { data, error } = await admin
      .from("sly_call_costs")
      .select("id, user_id, session_id, cost_gbp")
      .gte("created_at", range.start.toISOString())
      .lt("created_at", range.end.toISOString())
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      userId: String(row.user_id ?? ""),
      sessionId: row.session_id ? String(row.session_id) : null,
      costGbp: Number(row.cost_gbp),
    }));
  }, SLY_SPEND_PAGE_SIZE);
}

export async function runSlySpendAlert(input: {
  now?: Date;
  dryRun?: boolean;
}): Promise<SlySpendRun> {
  const now = input.now ?? new Date();
  const dryRun = input.dryRun === true;
  const range = londonDayRange(now);
  const to = alertEmail();
  if (!to) {
    return {
      ok: false,
      date: range.date,
      sent: false,
      reason: "config",
      learners: 0,
      dryRun,
      error: "SLY_SPEND_ALERT_EMAIL is not set",
    };
  }

  const admin = createServiceClient();
  const rows = await loadDaySpendRows(admin, range);

  const { data: claimed } = await admin
    .from("sly_spend_alert_days")
    .select("alert_on")
    .eq("alert_on", range.date)
    .maybeSingle();

  const plan = planSlySpendAlert({
    rows,
    alreadySent: Boolean(claimed),
  });

  if (!plan.send || dryRun) {
    return {
      ok: true,
      date: range.date,
      sent: false,
      reason: plan.reason === "over" && dryRun ? "over" : plan.reason,
      learners: plan.learners.length,
      dryRun,
    };
  }

  const { error: claimError } = await admin.from("sly_spend_alert_days").insert({
    alert_on: range.date,
    learner_count: plan.learners.length,
  });
  if (claimError) {
    if (claimError.code === "23505") {
      return {
        ok: true,
        date: range.date,
        sent: false,
        reason: "already_sent",
        learners: plan.learners.length,
        dryRun: false,
      };
    }
    throw new Error(claimError.message);
  }

  const sent = await sendSlySpendAlertEmail({
    date: range.date,
    to,
    learners: plan.learners,
  });
  if (!sent) {
    await admin.from("sly_spend_alert_days").delete().eq("alert_on", range.date);
    return {
      ok: false,
      date: range.date,
      sent: false,
      reason: "email_failed",
      learners: plan.learners.length,
      dryRun: false,
      error: "Alert email was not sent. The day was not claimed.",
    };
  }

  return {
    ok: true,
    date: range.date,
    sent: true,
    reason: "over",
    learners: plan.learners.length,
    dryRun: false,
  };
}

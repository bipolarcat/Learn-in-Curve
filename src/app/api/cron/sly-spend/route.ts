/**
 * Sly spend alert cron (LIC-250).
 *
 * POST or GET with `Authorization: Bearer $SLY_SPEND_CRON_SECRET`.
 * Emails SLY_SPEND_ALERT_EMAIL when a learner's Sly cost for the London
 * day is over £0.50. Nobody over the line: no email. A second run the
 * same day sends nothing. No learner is emailed.
 *
 * `?dry=1` or `?dryRun=1` reports the plan and does not send or claim the day.
 * Do not add a Railway service here. Claude wires the trigger.
 */

import { NextResponse } from "next/server";
import { runSlySpendAlert } from "@/lib/sly/run-spend-alert";
import { cronSecretMatches } from "@/lib/v4/study-reminder-token";
import { reminderDryRunRequested } from "@/lib/v4/study-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const secret = process.env.SLY_SPEND_CRON_SECRET;
  if (!cronSecretMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = reminderDryRunRequested(
    url.searchParams,
    process.env.SLY_SPEND_DRY_RUN,
  );

  try {
    const result = await runSlySpendAlert({ dryRun });
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    console.error(
      "[sly-spend] run failed",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export function GET(request: Request) {
  return handle(request);
}

export function POST(request: Request) {
  return handle(request);
}

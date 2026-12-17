/**
 * Study reminder cron (LIC-240).
 *
 * POST or GET with `Authorization: Bearer $STUDY_REMINDERS_CRON_SECRET`.
 * Sends nothing unless STUDY_REMINDERS_SEND=test, and then only to
 * V4_APP_USER_IDS. `?dryRun=1` reports who is due and does not send.
 *
 * There is no live mode. Real learners stay off until Sim approves.
 */

import { NextResponse } from "next/server";
import { getSiteOrigin } from "@/lib/site-origin";
import { runStudyReminders } from "@/lib/v4/run-study-reminders";
import { cronSecretMatches } from "@/lib/v4/study-reminder-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const secret = process.env.STUDY_REMINDERS_CRON_SECRET;
  if (!cronSecretMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";

  try {
    const result = await runStudyReminders({
      origin: getSiteOrigin(request),
      dryRun,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error(
      "[study-reminders] run failed",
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

#!/usr/bin/env node
/**
 * Hourly trigger for study reminders (LIC-262).
 *
 * This is a separate Railway cron service, not the web app.
 * Start command: node scripts/cron-study-reminders.mjs
 * Cron schedule: 0 * * * *
 * Restart policy: Never
 * Build command: node -e "process.exit(0)"
 *
 * It POSTs to the app with Authorization: Bearer $STUDY_REMINDERS_CRON_SECRET
 * and then exits. It does not send mail. The app sends only when
 * STUDY_REMINDERS_SEND=test, and only to V4_APP_USER_IDS.
 * STUDY_REMINDERS_DRY_RUN=1 adds ?dry=1 so the app sends nothing.
 * No secret value belongs in this file.
 */

import path from "node:path";
import { pathToFileURL } from "node:url";

export const DEFAULT_STUDY_REMINDER_CRON_URL =
  "https://www.learnincurve.com/api/cron/study-reminders";

export function studyReminderCronTarget(env) {
  const raw = (env.STUDY_REMINDERS_CRON_URL || DEFAULT_STUDY_REMINDER_CRON_URL).trim();
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("STUDY_REMINDERS_CRON_URL is not a URL");
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const https = url.protocol === "https:";
  const httpLocal = url.protocol === "http:" && local;
  if (!https && !httpLocal) {
    throw new Error("study reminder cron URL must be https");
  }
  if ((env.STUDY_REMINDERS_DRY_RUN ?? "").trim() === "1") {
    url.searchParams.set("dry", "1");
  }
  return url;
}

export async function triggerStudyReminderCron(env, fetchImpl = fetch) {
  const secret = env.STUDY_REMINDERS_CRON_SECRET ?? "";
  if (!secret.trim()) {
    return {
      ok: false,
      status: 0,
      summary: null,
      error: "missing STUDY_REMINDERS_CRON_SECRET",
    };
  }

  let url;
  try {
    url = studyReminderCronTarget(env);
  } catch (err) {
    return {
      ok: false,
      status: 0,
      summary: null,
      error: err instanceof Error ? err.message : "bad cron URL",
    };
  }

  try {
    const res = await fetchImpl(url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(20_000),
      headers: {
        Authorization: `Bearer ${secret}`,
        Accept: "application/json",
      },
    });
    if (res.status < 200 || res.status >= 300) {
      return { ok: false, status: res.status, summary: null };
    }
    const summary = await res.json().catch(() => null);
    return { ok: true, status: res.status, summary };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      summary: null,
      error: err instanceof Error ? err.message : "cron request failed",
    };
  }
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(path.resolve(entry)).href;
}

if (isDirectRun()) {
  const result = await triggerStudyReminderCron(process.env, fetch);
  const summary = result.summary;
  if (summary && typeof summary === "object") {
    console.log(
      JSON.stringify({
        ok: result.ok,
        status: result.status,
        mode: summary.mode,
        considered: summary.considered,
        sent: summary.sent,
        skipped: summary.skipped,
        dryRun: summary.dryRun,
      }),
    );
  } else {
    console.error(
      `[study-reminders] cron failed (${result.status}): ${result.error ?? "no summary"}`,
    );
  }
  process.exit(result.ok ? 0 : 1);
}

/**
 * Study reminder job (LIC-240).
 *
 * Sends nothing unless STUDY_REMINDERS_SEND is exactly `test`, and then only
 * to ids in V4_APP_USER_IDS. There is no live mode. Turning this on for real
 * learners is a hard stop for Sim.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/admin";
import { sendStudyReminderEmail } from "@/lib/notify/send-study-reminder";
import { loadReminderStudy } from "@/lib/v4/study-reminder-snapshot";
import { newReminderToken } from "@/lib/v4/study-reminder-token";
import {
  calendarDaysUntil,
  defaultReminderPrefs,
  dueReminderKinds,
  londonClock,
  normalizeSendMinute,
  parseUserIdList,
  reminderClaim,
  reminderSendMode,
  studyDayFromLookup,
  type ReminderKind,
  type ReminderPrefs,
} from "@/lib/v4/study-reminders";

const MAX_TEST_RECIPIENTS = 25;

type PrefsRow = {
  user_id: string;
  enabled: boolean;
  send_minute: number;
  unsubscribe_token: string;
};

type StudyDayRow = {
  user_id: string;
  study_day_mask: number | null;
};

type ProfileRow = {
  user_id: string;
  first_name: string | null;
  target_exam_date: string | null;
};

type SendRow = {
  user_id: string;
  kind: ReminderKind;
  send_key: string;
};

export type StudyReminderRunResult = {
  ok: true;
  mode: "off" | "test";
  dryRun: boolean;
  considered: number;
  sent: number;
  due: { userId: string; kinds: ReminderKind[] }[];
};

function prefsFromRow(row: PrefsRow | undefined): ReminderPrefs & { token: string | null } {
  if (!row) return { ...defaultReminderPrefs(), token: null };
  return {
    enabled: row.enabled !== false,
    sendMinute: normalizeSendMinute(row.send_minute),
    token: row.unsubscribe_token,
  };
}

function claimParts(kind: ReminderKind, londonDate: string, examDate: string) {
  const claim = reminderClaim(kind, londonDate, examDate);
  const sendKey = claim.slice(kind.length + 1);
  return { claim, sendKey };
}

async function ensureToken(
  admin: SupabaseClient,
  userId: string,
  token: string | null,
): Promise<string | null> {
  if (token) return token;
  const created = newReminderToken();
  const defaults = defaultReminderPrefs();
  const { error } = await admin.from("study_reminder_prefs").insert({
    user_id: userId,
    enabled: defaults.enabled,
    send_minute: defaults.sendMinute,
    unsubscribe_token: created,
  });
  if (!error) return created;

  const { data } = await admin
    .from("study_reminder_prefs")
    .select("unsubscribe_token")
    .eq("user_id", userId)
    .maybeSingle();
  const existing = data?.unsubscribe_token;
  return typeof existing === "string" && existing ? existing : null;
}

async function claimSend(
  admin: SupabaseClient,
  userId: string,
  kind: ReminderKind,
  sendKey: string,
): Promise<boolean> {
  const { error } = await admin.from("study_reminder_sends").insert({
    user_id: userId,
    kind,
    send_key: sendKey,
  });
  if (!error) return true;
  if (error.code === "23505") return false;
  console.error("[study-reminders] claim failed", userId, kind, error.message);
  return false;
}

async function releaseClaim(
  admin: SupabaseClient,
  userId: string,
  kind: ReminderKind,
  sendKey: string,
) {
  const { error } = await admin
    .from("study_reminder_sends")
    .delete()
    .eq("user_id", userId)
    .eq("kind", kind)
    .eq("send_key", sendKey);
  if (error) {
    console.error("[study-reminders] release claim failed", userId, kind, error.message);
  }
}

export async function runStudyReminders(input: {
  origin: string;
  now?: Date;
  dryRun?: boolean;
  env?: { STUDY_REMINDERS_SEND?: string; V4_APP_USER_IDS?: string };
}): Promise<StudyReminderRunResult> {
  const env = input.env ?? process.env;
  const dryRun = input.dryRun === true;
  const mode = reminderSendMode(env.STUDY_REMINDERS_SEND);
  if (mode !== "test") {
    return { ok: true, mode: "off", dryRun, considered: 0, sent: 0, due: [] };
  }

  const ids = parseUserIdList(env.V4_APP_USER_IDS).slice(0, MAX_TEST_RECIPIENTS);
  if (ids.length === 0) {
    return { ok: true, mode: "test", dryRun, considered: 0, sent: 0, due: [] };
  }

  const now = input.now ?? new Date();
  const clock = londonClock(now);
  const admin = createServiceClient();

  const [profilesRes, prefsRes, sendsRes, studyDaysRes] = await Promise.all([
    admin
      .from("profiles")
      .select("user_id, first_name, target_exam_date")
      .in("user_id", ids),
    admin
      .from("study_reminder_prefs")
      .select("user_id, enabled, send_minute, unsubscribe_token")
      .in("user_id", ids),
    admin
      .from("study_reminder_sends")
      .select("user_id, kind, send_key")
      .in("user_id", ids)
      .or(`send_key.eq."${clock.date}",kind.neq.daily`),
    admin
      .from("learner_study_settings")
      .select("user_id, study_day_mask")
      .in("user_id", ids),
  ]);

  if (profilesRes.error) throw new Error(profilesRes.error.message);
  if (prefsRes.error) throw new Error(prefsRes.error.message);
  if (sendsRes.error) throw new Error(sendsRes.error.message);

  // LIC-239 may not be applied yet. A missing table or any error means every day.
  const studyDaysFailed = Boolean(studyDaysRes.error);
  if (studyDaysRes.error) {
    console.error(
      "[study-reminders] study days unavailable, sending the daily note every day",
      studyDaysRes.error.message,
    );
  }
  const studyDayByUser = new Map<string, number | null>();
  if (!studyDaysFailed) {
    for (const row of (studyDaysRes.data ?? []) as StudyDayRow[]) {
      const mask = row.study_day_mask;
      studyDayByUser.set(
        row.user_id,
        typeof mask === "number" ? mask : mask == null ? null : Number(mask),
      );
    }
  }

  const profiles = new Map(
    ((profilesRes.data ?? []) as ProfileRow[]).map((row) => [row.user_id, row]),
  );
  const prefs = new Map(
    ((prefsRes.data ?? []) as PrefsRow[]).map((row) => [row.user_id, row]),
  );
  const sentByUser = new Map<string, string[]>();
  for (const row of (sendsRes.data ?? []) as SendRow[]) {
    const list = sentByUser.get(row.user_id) ?? [];
    list.push(`${row.kind}:${row.send_key}`);
    sentByUser.set(row.user_id, list);
  }

  const due: { userId: string; kinds: ReminderKind[] }[] = [];
  let sent = 0;

  for (const userId of ids) {
    const profile = profiles.get(userId);
    const examDate = profile?.target_exam_date?.slice(0, 10) ?? null;
    const settings = prefsFromRow(prefs.get(userId));
    const studyDay = studyDayFromLookup(
      {
        failed: studyDaysFailed,
        mask: studyDaysFailed ? null : (studyDayByUser.get(userId) ?? null),
      },
      clock.isoWeekday,
    );
    const kinds = dueReminderKinds(
      {
        ...settings,
        examDate,
        sentClaims: sentByUser.get(userId) ?? [],
        studyDay,
      },
      now,
    );
    if (kinds.length === 0 || !examDate) continue;
    due.push({ userId, kinds });
    if (dryRun) continue;

    const days = calendarDaysUntil(examDate, clock.date);
    if (days == null || days < 0) continue;

    const { data: userData, error: userError } =
      await admin.auth.admin.getUserById(userId);
    const email = userData.user?.email?.trim() ?? "";
    if (userError || !email.includes("@")) {
      console.error("[study-reminders] no email", userId);
      continue;
    }

    const study = await loadReminderStudy(admin, userId, examDate, now);
    if (!study) continue;

    const token = await ensureToken(admin, userId, settings.token);
    if (!token) {
      console.error("[study-reminders] no off token", userId);
      continue;
    }

    for (const kind of kinds) {
      const { sendKey } = claimParts(kind, clock.date, examDate);
      const claimed = await claimSend(admin, userId, kind, sendKey);
      if (!claimed) continue;
      const ok = await sendStudyReminderEmail({
        kind,
        to: email,
        days,
        planMinutes: study.planMinutes,
        nextLabel: study.nextLabel,
        firstName: profile?.first_name ?? null,
        origin: input.origin,
        token,
        idempotencyKey: `study-reminder-${userId}-${kind}-${sendKey}`,
      });
      if (!ok) {
        await releaseClaim(admin, userId, kind, sendKey);
        continue;
      }
      sent += 1;
    }
  }

  return {
    ok: true,
    mode: "test",
    dryRun,
    considered: ids.length,
    sent,
    due,
  };
}

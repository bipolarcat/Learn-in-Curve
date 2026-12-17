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
  londonClock,
  normalizeSendMinute,
  parseUserIdList,
  planReminderDeliveries,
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
  /** Allowlisted users this run looked at. Zero when sending is off. */
  considered: number;
  /** Emails actually handed to the sender. */
  sent: number;
  /** Due emails that were not sent, including a dry run. */
  skipped: number;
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
  /** Tests pass a stand-in. Production uses the service role client. */
  admin?: SupabaseClient;
  loadStudy?: typeof loadReminderStudy;
  send?: typeof sendStudyReminderEmail;
}): Promise<StudyReminderRunResult> {
  const env = input.env ?? process.env;
  const dryRun = input.dryRun === true;
  const mode = reminderSendMode(env.STUDY_REMINDERS_SEND);
  const idle = {
    ok: true as const,
    dryRun,
    considered: 0,
    sent: 0,
    skipped: 0,
    due: [] as { userId: string; kinds: ReminderKind[] }[],
  };
  if (mode !== "test") {
    return { ...idle, mode: "off" };
  }

  const ids = parseUserIdList(env.V4_APP_USER_IDS).slice(0, MAX_TEST_RECIPIENTS);
  if (ids.length === 0) {
    return { ...idle, mode: "test" };
  }

  const now = input.now ?? new Date();
  const clock = londonClock(now);
  const admin = input.admin ?? createServiceClient();
  const loadStudy = input.loadStudy ?? loadReminderStudy;
  const sendEmail = input.send ?? sendStudyReminderEmail;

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

  const planned = planReminderDeliveries({
    dryRun,
    now,
    users: ids.map((userId) => {
      const profile = profiles.get(userId);
      const settings = prefsFromRow(prefs.get(userId));
      return {
        userId,
        enabled: settings.enabled,
        sendMinute: settings.sendMinute,
        examDate: profile?.target_exam_date?.slice(0, 10) ?? null,
        sentClaims: sentByUser.get(userId) ?? [],
        studyDay: studyDayFromLookup(
          {
            failed: studyDaysFailed,
            mask: studyDaysFailed ? null : (studyDayByUser.get(userId) ?? null),
          },
          clock.isoWeekday,
        ),
      };
    }),
  });

  if (dryRun) {
    return {
      ok: true,
      mode: "test",
      dryRun,
      considered: ids.length,
      sent: 0,
      skipped: planned.skipped,
      due: planned.due,
    };
  }

  const deliveriesByUser = new Map<string, typeof planned.deliveries>();
  for (const delivery of planned.deliveries) {
    const list = deliveriesByUser.get(delivery.userId);
    if (list) list.push(delivery);
    else deliveriesByUser.set(delivery.userId, [delivery]);
  }

  let sent = 0;
  let skipped = 0;

  for (const [userId, deliveries] of deliveriesByUser) {
    const profile = profiles.get(userId);
    const examDate = profile?.target_exam_date?.slice(0, 10) ?? "";
    const settings = prefsFromRow(prefs.get(userId));
    const days = calendarDaysUntil(examDate, clock.date);
    if (days == null || days < 0) {
      skipped += deliveries.length;
      continue;
    }

    const { data: userData, error: userError } =
      await admin.auth.admin.getUserById(userId);
    const email = userData.user?.email?.trim() ?? "";
    if (userError || !email.includes("@")) {
      console.error("[study-reminders] no email", userId);
      skipped += deliveries.length;
      continue;
    }

    const study = await loadStudy(admin, userId, examDate, now);
    if (!study) {
      skipped += deliveries.length;
      continue;
    }

    const token = await ensureToken(admin, userId, settings.token);
    if (!token) {
      console.error("[study-reminders] no off token", userId);
      skipped += deliveries.length;
      continue;
    }

    for (const delivery of deliveries) {
      const claimed = await claimSend(
        admin,
        userId,
        delivery.kind,
        delivery.sendKey,
      );
      if (!claimed) {
        skipped += 1;
        continue;
      }
      const ok = await sendEmail({
        kind: delivery.kind,
        to: email,
        days,
        planMinutes: study.planMinutes,
        nextLabel: study.nextLabel,
        firstName: profile?.first_name ?? null,
        origin: input.origin,
        token,
        idempotencyKey: `study-reminder-${userId}-${delivery.kind}-${delivery.sendKey}`,
      });
      if (!ok) {
        await releaseClaim(admin, userId, delivery.kind, delivery.sendKey);
        skipped += 1;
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
    skipped,
    due: planned.due,
  };
}

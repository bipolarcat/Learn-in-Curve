"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { normalizeSendMinute } from "@/lib/v4/study-reminders";
import { newReminderToken } from "@/lib/v4/study-reminder-token";

export type SaveStudyRemindersResult =
  | { ok: true }
  | { ok: false; error: string };

export async function saveStudyReminders(input: {
  enabled: boolean;
  sendMinute: number;
}): Promise<SaveStudyRemindersResult> {
  if (typeof input?.enabled !== "boolean") {
    return { ok: false, error: "Choose on or off." };
  }
  const sendMinute = normalizeSendMinute(input.sendMinute);
  if (sendMinute !== input.sendMinute || sendMinute % 60 !== 0) {
    return { ok: false, error: "Pick an hour." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "You need to be signed in." };
  }

  const { data: existing, error: readError } = await supabase
    .from("study_reminder_prefs")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError) {
    console.error("[study-reminders] read failed", readError.message);
    return { ok: false, error: "We couldn't save that. Try again in a minute." };
  }

  const now = new Date().toISOString();
  const write = existing
    ? supabase
        .from("study_reminder_prefs")
        .update({
          enabled: input.enabled,
          send_minute: sendMinute,
          updated_at: now,
        })
        .eq("user_id", user.id)
    : supabase.from("study_reminder_prefs").insert({
        user_id: user.id,
        enabled: input.enabled,
        send_minute: sendMinute,
        unsubscribe_token: newReminderToken(),
        updated_at: now,
      });

  const { error } = await write;
  if (error) {
    console.error("[study-reminders] save failed", error.message);
    return { ok: false, error: "We couldn't save that. Try again in a minute." };
  }

  revalidatePath("/dashboard/you");
  return { ok: true };
}

/**
 * Confirm button on the signed-out off page. Matches the email token.
 * Opening the link must not call this: mail scanners follow GET links.
 */
export async function turnOffStudyRemindersByToken(token: string): Promise<void> {
  const cleaned = token.trim();
  if (cleaned.length < 20) {
    redirect("/reminders/off");
  }

  const admin = createServiceClient();
  const { error } = await admin
    .from("study_reminder_prefs")
    .update({
      enabled: false,
      updated_at: new Date().toISOString(),
    })
    .eq("unsubscribe_token", cleaned);

  if (error) {
    console.error("[study-reminders] off failed", error.message);
    redirect(`/reminders/off?token=${encodeURIComponent(cleaned)}&error=1`);
  }

  revalidatePath("/dashboard/you");
  redirect(`/reminders/off?token=${encodeURIComponent(cleaned)}`);
}

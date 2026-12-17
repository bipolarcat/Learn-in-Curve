import type { SupabaseClient } from "@supabase/supabase-js";
import {
  defaultReminderPrefs,
  normalizeSendMinute,
  type ReminderPrefs,
} from "@/lib/v4/study-reminders";

export type StudyReminderSettings = ReminderPrefs & {
  saved: boolean;
};

/** Missing row, or a table that is not applied yet: reminders on at 7:00 pm. */
export async function readStudyReminderSettings(
  supabase: SupabaseClient,
  userId: string,
): Promise<StudyReminderSettings> {
  const defaults = defaultReminderPrefs();
  const { data, error } = await supabase
    .from("study_reminder_prefs")
    .select("enabled, send_minute")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    if (error) {
      console.error("[study-reminders] prefs read failed", error.message);
    }
    return { ...defaults, saved: false };
  }

  return {
    enabled: data.enabled !== false,
    sendMinute: normalizeSendMinute(data.send_minute),
    saved: true,
  };
}

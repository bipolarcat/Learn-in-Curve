/**
 * Sends one study reminder or exam countdown via Resend.
 * Test accounts are internal addresses, so this path does not use the
 * marketing internal-email skip. The caller decides who is allowed.
 */

import { notifyFrom } from "@/lib/notify/senders";
import type { ReminderKind } from "@/lib/v4/study-reminders";
import { buildReminderMessage } from "@/lib/v4/study-reminder-copy";

export async function sendStudyReminderEmail(input: {
  kind: ReminderKind;
  to: string;
  days: number;
  planMinutes: number;
  nextLabel: string;
  firstName: string | null;
  origin: string;
  token: string;
  idempotencyKey: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[study-reminders] RESEND_API_KEY is not configured");
    return false;
  }

  let message: ReturnType<typeof buildReminderMessage>;
  try {
    message = buildReminderMessage(input);
  } catch (err) {
    console.error(
      "[study-reminders] copy blocked",
      err instanceof Error ? err.message : err,
    );
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        from: notifyFrom(),
        to: [input.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        headers: {
          "List-Unsubscribe": `<${input.origin.replace(/\/+$/, "")}/reminders/off?token=${encodeURIComponent(input.token)}>`,
        },
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[study-reminders] Resend error", res.status, body);
      return false;
    }
    return true;
  } catch (err) {
    console.error(
      "[study-reminders] send failed",
      err instanceof Error ? err.message : err,
    );
    return false;
  }
}

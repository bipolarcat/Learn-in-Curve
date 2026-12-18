/**
 * Daily Sly spend alert to Sim only (LIC-250).
 * No learner is a recipient. Address comes from SLY_SPEND_ALERT_EMAIL.
 */

import { alertFrom } from "@/lib/notify/senders";
import {
  slySpendAlertBody,
  type SpendLearner,
} from "@/lib/sly/spend-alert";

export async function sendSlySpendAlertEmail(input: {
  date: string;
  to: string;
  learners: readonly SpendLearner[];
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[sly-spend] RESEND_API_KEY is not configured");
    return false;
  }
  const to = input.to.trim();
  if (!to || input.learners.length === 0) return false;

  const message = slySpendAlertBody({
    date: input.date,
    learners: input.learners,
  });

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `sly-spend-${input.date}`,
      },
      body: JSON.stringify({
        from: alertFrom(),
        to: [to],
        subject: message.subject,
        text: message.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[sly-spend] Resend error", res.status, body);
      return false;
    }
    return true;
  } catch (err) {
    console.error(
      "[sly-spend] send threw",
      err instanceof Error ? err.message : err,
    );
    return false;
  }
}

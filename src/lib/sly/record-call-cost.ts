/**
 * Writes one Sly model cost row (LIC-250). Service role only.
 * A failure is logged and swallowed: the learner's reply must still save.
 */

import { createServiceClient } from "@/lib/supabase/admin";
import { estimateSlyCostGbp } from "@/lib/sly/cost-config";

export async function recordSlyCallCost(input: {
  userId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  sessionId?: string | null;
}): Promise<void> {
  const costGbp = estimateSlyCostGbp(input.inputTokens, input.outputTokens);
  try {
    const admin = createServiceClient();
    const { error } = await admin.from("sly_call_costs").insert({
      user_id: input.userId,
      session_id: input.sessionId ?? null,
      model: input.model,
      input_tokens: Math.max(0, Math.round(input.inputTokens)),
      output_tokens: Math.max(0, Math.round(input.outputTokens)),
      cost_gbp: costGbp,
    });
    if (error) {
      console.error("[sly-cost] insert failed", error.message);
    }
  } catch (err) {
    console.error(
      "[sly-cost] insert failed",
      err instanceof Error ? err.message : err,
    );
  }
}

/**
 * Our cost for Sly model calls (LIC-250). Never shown to learners.
 *
 * Rates are the Gemini 3 Flash prices this app already uses for tutor
 * fair-usage maths (USD per million tokens), plus the same fixed USD per
 * GBP. Change them here when the provider price changes.
 */

export const SLY_INPUT_USD_PER_M = 0.5;
export const SLY_OUTPUT_USD_PER_M = 3.0;
export const SLY_USD_PER_GBP = 1.27;

/** Email Sim when one learner's Sly cost for the London day is over this. */
export const SLY_DAILY_ALERT_GBP = 0.5;

/** About 6,000 input tokens and 800 output tokens per Sly call. */
export const SLY_MAX_INPUT_TOKENS = 6000;
export const SLY_MAX_OUTPUT_TOKENS = 800;

/** 20 learner messages per 10 minutes. The next one is asked to try a card. */
export const SLY_MAX_MESSAGES_PER_WINDOW = 20;
export const SLY_MESSAGE_WINDOW_MS = 10 * 60 * 1000;

/** Usage meter paints orange at this remaining share. */
export const SLY_LOW_ALLOWANCE_PERCENT = 20;

/**
 * Share left (0 to 1) when the allowance crosses to low, otherwise null.
 * Fires once per crossing, including the first reading if it is already low.
 */
export function allowanceLowShare(
  previousPercent: number | null,
  nextPercent: number | null,
): number | null {
  if (nextPercent == null || !Number.isFinite(nextPercent)) return null;
  if (nextPercent > SLY_LOW_ALLOWANCE_PERCENT) return null;
  if (
    previousPercent != null &&
    previousPercent <= SLY_LOW_ALLOWANCE_PERCENT
  ) {
    return null;
  }
  const clamped = Math.max(0, Math.min(100, nextPercent));
  return Math.round(clamped) / 100;
}

export const SLY_TRY_A_CARD = "That's a lot for one go. Try a card instead.";

/** Estimated GBP for one call. Six decimal places. Zero when there are no tokens. */
export function estimateSlyCostGbp(
  inputTokens: number,
  outputTokens: number,
): number {
  const input = Number.isFinite(inputTokens) ? Math.max(0, inputTokens) : 0;
  const output = Number.isFinite(outputTokens) ? Math.max(0, outputTokens) : 0;
  const usd =
    (input * SLY_INPUT_USD_PER_M + output * SLY_OUTPUT_USD_PER_M) / 1_000_000;
  if (usd <= 0) return 0;
  return Math.round((usd / SLY_USD_PER_GBP) * 1_000_000) / 1_000_000;
}

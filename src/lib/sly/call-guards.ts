/**
 * Sly call guards (LIC-250). Only applied when the coach prompt is on.
 * Above either limit, Sly asks for a card and the model is not called.
 */

import {
  SLY_MAX_INPUT_TOKENS,
  SLY_MAX_MESSAGES_PER_WINDOW,
  SLY_MESSAGE_WINDOW_MS,
  SLY_TRY_A_CARD,
} from "@/lib/sly/cost-config";

export type GuardMessage = { role: string; content: string };

/** Rough token count: 4 characters per token, plus a small per-message overhead. */
export function estimateTextTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.ceil(trimmed.length / 4);
}

export function estimateCallTokens(
  systemPrompt: string,
  messages: readonly { content: string }[],
): number {
  let total = estimateTextTokens(systemPrompt);
  for (const message of messages) {
    total += estimateTextTokens(message.content) + 4;
  }
  return total;
}

export function countRecentUserMessages(
  rows: readonly { role: string; created_at: string }[],
  nowMs: number,
  windowMs = SLY_MESSAGE_WINDOW_MS,
): number {
  const cutoff = nowMs - windowMs;
  let count = 0;
  for (const row of rows) {
    if (row.role !== "user") continue;
    const at = Date.parse(row.created_at);
    if (Number.isFinite(at) && at >= cutoff && at <= nowMs) count += 1;
  }
  return count;
}

/**
 * Drop the oldest turns until the call fits under the input cap.
 * The current user message stays. If that plus the system prompt is
 * still over the cap, the call is blocked.
 */
export function fitSlyInput<T extends GuardMessage>(
  systemPrompt: string,
  messages: readonly T[],
): { messages: T[]; blocked: boolean } {
  if (messages.length === 0) {
    return {
      messages: [],
      blocked: estimateCallTokens(systemPrompt, []) > SLY_MAX_INPUT_TOKENS,
    };
  }
  const current = messages[messages.length - 1]!;
  let prior = messages.slice(0, -1);
  while (
    estimateCallTokens(systemPrompt, [...prior, current]) > SLY_MAX_INPUT_TOKENS &&
    prior.length > 0
  ) {
    prior = prior.slice(1);
  }
  const fitted = [...prior, current];
  return {
    messages: fitted,
    blocked: estimateCallTokens(systemPrompt, fitted) > SLY_MAX_INPUT_TOKENS,
  };
}

export function slyTurnGuard<T extends GuardMessage>(input: {
  recentUserMessages: number;
  systemPrompt: string;
  messages: readonly T[];
}):
  | { ok: true; messages: T[] }
  | { ok: false; reason: "rate" | "input"; reply: string } {
  if (input.recentUserMessages >= SLY_MAX_MESSAGES_PER_WINDOW) {
    return { ok: false, reason: "rate", reply: SLY_TRY_A_CARD };
  }
  const fitted = fitSlyInput(input.systemPrompt, input.messages);
  if (fitted.blocked) {
    return { ok: false, reason: "input", reply: SLY_TRY_A_CARD };
  }
  return { ok: true, messages: fitted.messages };
}

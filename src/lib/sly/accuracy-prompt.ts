/**
 * Builds one accuracy-test turn from the real coach prompt and context
 * pack (LIC-250). No learner account and no database write.
 */

import {
  buildContextPack,
  serializeContextPack,
} from "@/lib/sly/context-pack";
import { buildSlyCoachPrompt } from "@/lib/sly/coach-prompt";
import { notesToLicLo } from "@/lib/sly/notes-to-pack";

export function buildAccuracyTurn(input: {
  lo: number;
  notes: unknown;
  questionIds: string[];
  userPrompt: string;
  questionInHand?: string | null;
}): { system: string; user: string; packText: string } | { error: string } {
  const lo = notesToLicLo(input.notes);
  if (!lo) return { error: `No notes for LO ${input.lo}` };
  if (lo.loNumber !== input.lo) {
    return {
      error: `Notes are LO ${lo.loNumber}, prompt asked for LO ${input.lo}`,
    };
  }
  const pack = buildContextPack({
    lo,
    questionIds: input.questionIds,
    freshLearner: false,
    mastery: null,
  });
  const system = buildSlyCoachPrompt(pack);
  const hand = input.questionInHand?.trim();
  const user = hand
    ? `${input.userPrompt.trim()}\n\nQuestion in hand. No attempt yet.\n${hand}`
    : input.userPrompt.trim();
  return { system, user, packText: serializeContextPack(pack) };
}

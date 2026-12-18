/**
 * Pocket practice (LIC-241).
 *
 * A 2-minute set of 5. Due Mistakes deck questions first (same 1, 3, 7
 * day retry order as Practice), then weak LOs, then any other bank
 * question the learner can already open. Existing questions only.
 * Deck rows are updated like Practice. Quiz scores are not.
 */

import { canAccessQuizSet, type PmqTier } from "@/lib/pmq/tiers";
import {
  isPracticeQuizContext,
  parseQuizSetNumber,
} from "@/lib/pmq/quiz-sets";
import { loNeedsWork, type LoQuizScore } from "@/lib/v4/sly-plan";

export const POCKET_SIZE = 5;
export const POCKET_SECONDS = 2 * 60;

export type PocketQuestion = {
  id: string;
  prompt: string;
  options: string[] | Record<string, string>;
  items?: string[] | null;
};

export type PocketBankRef = {
  id: string;
  loNumber: number;
};

export type CourseTier = PmqTier;

export function formatPocketClock(secondsLeft: number): string {
  const total = Math.max(0, Math.floor(secondsLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function shufflePocket<T>(
  items: readonly T[],
  random: () => number = Math.random,
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const current = copy[i];
    copy[i] = copy[j] as T;
    copy[j] = current as T;
  }
  return copy;
}

export function normalizePocketOptions(
  value: unknown,
): string[] | Record<string, string> | null {
  if (Array.isArray(value)) {
    const options = value.filter(
      (item): item is string => typeof item === "string" && item.trim().length > 0,
    );
    return options.length >= 2 ? options : null;
  }
  if (!value || typeof value !== "object") return null;
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw !== "string" || raw.trim().length === 0) continue;
    out[key.toLowerCase()] = raw;
  }
  return Object.keys(out).length >= 2 ? out : null;
}

export function pocketOptionEntries(
  options: string[] | Record<string, string>,
): { value: string; label: string }[] {
  if (Array.isArray(options)) {
    return options.map((text, index) => {
      const letter = String.fromCharCode(97 + index);
      return { value: letter, label: `${letter.toUpperCase()}. ${text}` };
    });
  }
  return Object.keys(options)
    .sort()
    .map((key) => ({
      value: key.toLowerCase(),
      label: `${key.toUpperCase()}. ${options[key]}`,
    }));
}

/**
 * Letter keys win when the stored answer is a letter. Otherwise compare
 * the option text, so a bank that stores the full answer still marks.
 */
export function gradePocketChoice(input: {
  expected: string | null | undefined;
  submitted: string;
  options: string[] | Record<string, string>;
}): boolean {
  const submitted = input.submitted.trim().toLowerCase();
  const expected = String(input.expected ?? "").trim().toLowerCase();
  if (!submitted || !expected) return false;
  const entries = pocketOptionEntries(input.options);
  const keys = new Set(entries.map((entry) => entry.value));
  if (keys.has(expected)) return submitted === expected;
  const chosen = entries.find((entry) => entry.value === submitted);
  if (!chosen) return false;
  const text = chosen.label.replace(/^[a-z]\.\s*/i, "").trim().toLowerCase();
  return text.length > 0 && text === expected;
}

/** Option value that matches the stored answer, for marking after a check. */
export function pocketCorrectValue(
  expected: string | null | undefined,
  options: string[] | Record<string, string>,
): string | null {
  const entries = pocketOptionEntries(options);
  const match = entries.find((entry) =>
    gradePocketChoice({ expected, submitted: entry.value, options }),
  );
  return match?.value ?? null;
}

export function pmqPocketContextAllowed(
  context: string,
  tier: CourseTier,
  inDeck: boolean,
): boolean {
  if (inDeck) return true;
  if (!isPracticeQuizContext(context)) return false;
  const setNumber = parseQuizSetNumber(context);
  if (setNumber == null) return false;
  return canAccessQuizSet(tier, setNumber);
}

export function pfqPocketQuestionAllowed(input: {
  tier: CourseTier;
  inDeck: boolean;
  active: boolean;
  type: string;
  mockSet: number | null;
  inFreeSample: boolean;
}): boolean {
  if (input.type !== "single") return false;
  if (input.inDeck) return true;
  if (!input.active || input.mockSet != null) return false;
  if (input.tier === "starter") return input.inFreeSample;
  return true;
}

export function selectPocketQuestions(input: {
  dueIds: readonly string[];
  weakGroups: readonly { ids: readonly string[] }[];
  fallbackIds: readonly string[];
  size?: number;
}): string[] {
  const size = input.size ?? POCKET_SIZE;
  const chosen: string[] = [];
  const seen = new Set<string>();

  const take = (id: string) => {
    if (!id || seen.has(id) || chosen.length >= size) return false;
    seen.add(id);
    chosen.push(id);
    return true;
  };

  for (const id of input.dueIds) take(id);

  const pools = input.weakGroups.map((group) =>
    group.ids.filter((id) => id && !seen.has(id)),
  );
  let progressed = true;
  while (chosen.length < size && progressed) {
    progressed = false;
    for (const pool of pools) {
      if (chosen.length >= size) break;
      const next = pool.shift();
      if (!next) continue;
      if (take(next)) progressed = true;
    }
  }

  for (const id of input.fallbackIds) {
    if (chosen.length >= size) break;
    take(id);
  }
  return chosen;
}

/**
 * Due ids stay in front. Weak LOs (lowest score first) are round-robin.
 * Anything already on the deck is not used as fill, so a scheduled retry
 * is not pulled early. Returns fewer than 5 only when the bank cannot fill.
 */
export function assemblePocketIds(input: {
  dueIds: readonly string[];
  scores: readonly LoQuizScore[];
  bank: readonly PocketBankRef[];
  deckIds: readonly string[];
  size?: number;
  random?: () => number;
}): string[] {
  const random = input.random ?? Math.random;
  const blocked = new Set(input.deckIds);
  const byLo = new Map<number, string[]>();
  for (const row of input.bank) {
    if (!row.id || blocked.has(row.id)) continue;
    const list = byLo.get(row.loNumber) ?? [];
    list.push(row.id);
    byLo.set(row.loNumber, list);
  }
  for (const [lo, ids] of byLo) {
    byLo.set(lo, shufflePocket(ids, random));
  }

  const weakGroups = input.scores
    .filter((score) => loNeedsWork(score))
    .map((score) => ({
      loNumber: score.loNumber,
      ratio: score.correct / score.total,
      ids: byLo.get(score.loNumber) ?? [],
    }))
    .sort((a, b) => a.ratio - b.ratio || a.loNumber - b.loNumber);

  const weakLos = new Set(weakGroups.map((group) => group.loNumber));
  const rest: string[] = [];
  const otherLos = [...byLo.keys()]
    .filter((lo) => !weakLos.has(lo))
    .sort((a, b) => a - b);
  for (const lo of otherLos) rest.push(...(byLo.get(lo) ?? []));

  return selectPocketQuestions({
    dueIds: input.dueIds,
    weakGroups,
    fallbackIds: shufflePocket(rest, random),
    size: input.size,
  });
}

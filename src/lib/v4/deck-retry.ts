/**
 * Mistakes deck retry marking (LIC-265).
 *
 * Multiple choice uses the same letter rule as Pocket practice.
 * Select-from-list marks each gap against the answer object.
 * Written answers are left in the table, but a retry card cannot mark them,
 * so reads and new syncs leave them out.
 */

import {
  gradePocketChoice,
  normalizePocketOptions,
} from "@/lib/v4/pocket-practice";

export type DeckChoiceOptions = string[] | Record<string, string>;

export type DeckQuestion = {
  id: string;
  prompt: string;
  kind: "pmq" | "pfq";
} & (
  | { questionType: "multiple_choice"; options: DeckChoiceOptions }
  | { questionType: "select_from_list"; options: Record<string, string[]> }
);

export function isWrittenDeckQuestion(questionType: unknown): boolean {
  return questionType === "short_answer" || questionType === "long_answer";
}

/** Keeps order. A missing type stays, so a failed lookup does not hide the deck. */
export function filterDeckQuestionIds(
  ids: readonly string[],
  typeById: Readonly<Record<string, string>>,
): string[] {
  return ids.filter((id) => !isWrittenDeckQuestion(typeById[id]));
}

export function parseSelectFromListOptions(
  value: unknown,
): Record<string, string[]> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string[]> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(raw)) return null;
    const options = raw.filter(
      (item): item is string => typeof item === "string" && item.trim().length > 0,
    );
    if (options.length === 0) return null;
    out[key.trim().toLowerCase()] = options;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function asStringRecord(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw !== "string") return null;
    out[key] = raw;
  }
  return out;
}

export function gradeSelectFromList(input: {
  expected: Record<string, string> | null;
  submitted: Record<string, string> | null;
}): { correct: boolean; gaps: Record<string, boolean> } {
  const gaps: Record<string, boolean> = {};
  if (!input.expected) return { correct: false, gaps };
  const expectedKeys = Object.keys(input.expected);
  if (expectedKeys.length === 0) return { correct: false, gaps };

  const submitted = new Map<string, string>();
  for (const [key, value] of Object.entries(input.submitted ?? {})) {
    submitted.set(key.trim().toLowerCase(), value.trim().toLowerCase());
  }

  let correct = true;
  for (const key of expectedKeys) {
    const id = key.trim().toLowerCase();
    const expected = input.expected[key].trim().toLowerCase();
    const ok = expected.length > 0 && submitted.get(id) === expected;
    gaps[id] = ok;
    if (!ok) correct = false;
  }
  return { correct, gaps };
}

/**
 * One marker for the deck. Choice questions go through gradePocketChoice.
 * Select-from-list returns a boolean per gap. Written questions are never correct.
 */
export function gradeDeckAnswer(input: {
  questionType: string;
  expected: unknown;
  submitted: string | Record<string, string>;
  options: unknown;
}): { correct: boolean; gaps: Record<string, boolean> | null } {
  if (isWrittenDeckQuestion(input.questionType)) {
    return { correct: false, gaps: null };
  }
  if (input.questionType === "select_from_list") {
    const graded = gradeSelectFromList({
      expected: asStringRecord(input.expected),
      submitted:
        typeof input.submitted === "string" ? null : asStringRecord(input.submitted),
    });
    return { correct: graded.correct, gaps: graded.gaps };
  }
  const options = normalizePocketOptions(input.options);
  if (
    !options ||
    typeof input.submitted !== "string" ||
    typeof input.expected !== "string"
  ) {
    return { correct: false, gaps: null };
  }
  return {
    correct: gradePocketChoice({
      expected: input.expected,
      submitted: input.submitted,
      options,
    }),
    gaps: null,
  };
}

export function toDeckQuestion(input: {
  id: string;
  prompt: string;
  kind: "pmq" | "pfq";
  questionType: string | null;
  options: unknown;
}): DeckQuestion | null {
  const id = input.id.trim();
  if (!id) return null;
  const prompt = input.prompt ?? "";
  if (input.kind === "pfq") {
    return {
      id,
      prompt,
      kind: "pfq",
      questionType: "multiple_choice",
      options: normalizePocketOptions(input.options) ?? [],
    };
  }
  if (isWrittenDeckQuestion(input.questionType)) return null;
  if (input.questionType === "select_from_list") {
    const options = parseSelectFromListOptions(input.options);
    if (!options) return null;
    return {
      id,
      prompt,
      kind: "pmq",
      questionType: "select_from_list",
      options,
    };
  }
  const options = normalizePocketOptions(input.options);
  if (!options) return null;
  return {
    id,
    prompt,
    kind: "pmq",
    questionType: "multiple_choice",
    options,
  };
}

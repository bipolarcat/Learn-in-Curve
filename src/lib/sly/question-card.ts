/**
 * Question cards (LIC-245).
 *
 * The model may only name a bank id. The app renders the real question.
 * A missing id, or an id from another course or LO, is a short fallback.
 * The raw card JSON is never streamed or saved.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { loNumberFromLabel } from "@/lib/pmq/lo-number";

export const QUESTION_CARD_FALLBACK =
  "I could not load that question for this topic. Ask me to try another.";

export type QuestionCardInstruction = {
  card: "question";
  question_id: string;
};

export type BankQuestion = {
  id: string;
  prompt: string;
  loNumber: number;
  options?: string[] | Record<string, string> | null;
  /** Present on some bank rows. Never copied into the rendered card. */
  correctAnswer?: unknown;
};

export type RenderedQuestionCard = {
  questionId: string;
  loNumber: number;
  prompt: string;
  options: { key: string; text: string }[];
};

function letter(index: number): string {
  return String.fromCharCode("A".charCodeAt(0) + index);
}

export function parseQuestionCards(text: string): QuestionCardInstruction[] {
  const cards: QuestionCardInstruction[] = [];
  const seen = new Set<string>();
  for (let start = text.indexOf("{"); start !== -1; start = text.indexOf("{", start + 1)) {
    const end = text.indexOf("}", start);
    if (end === -1) break;
    const slice = text.slice(start, end + 1);
    try {
      const parsed = JSON.parse(slice) as {
        card?: unknown;
        question_id?: unknown;
      };
      if (parsed.card !== "question") continue;
      if (typeof parsed.question_id !== "string" || !parsed.question_id) continue;
      if (seen.has(parsed.question_id)) continue;
      seen.add(parsed.question_id);
      cards.push({ card: "question", question_id: parsed.question_id });
    } catch {
      // Not a card. Keep scanning.
    }
  }
  return cards;
}

function optionEntries(
  options: BankQuestion["options"],
): { key: string; text: string }[] {
  if (!options) return [];
  if (Array.isArray(options)) {
    return options
      .filter((text): text is string => typeof text === "string" && text.length > 0)
      .map((text, index) => ({ key: letter(index), text }));
  }
  return Object.entries(options)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(([key, text]) => ({ key, text }));
}

/**
 * Render the bank question for this LO. Returns null when the id is unknown
 * or belongs to a different LO. Correct answers are never included.
 */
export function renderQuestionCard(
  instruction: QuestionCardInstruction,
  question: BankQuestion | null | undefined,
  loInHand: number,
): RenderedQuestionCard | null {
  if (instruction.card !== "question") return null;
  if (!question) return null;
  if (question.id !== instruction.question_id) return null;
  if (question.loNumber !== loInHand) return null;
  const prompt = question.prompt?.trim() ?? "";
  if (!prompt) return null;
  return {
    questionId: question.id,
    loNumber: question.loNumber,
    prompt,
    options: optionEntries(question.options),
  };
}

export function renderQuestionCardText(card: RenderedQuestionCard): string {
  const lines = [card.prompt];
  if (card.options.length) {
    lines.push("");
    for (const option of card.options) {
      lines.push(`${option.key}. ${option.text}`);
    }
  }
  return lines.join("\n");
}

export type CoachReplyBuffer = {
  /** Text safe to stream now. Empty while a `{` reply is still held. */
  push(chunk: string): string;
  /** True once the reply started with `{` and is waiting to be replaced. */
  isHolding(): boolean;
};

/**
 * Holds a coach reply that starts with `{` so card JSON is not streamed.
 * Any other reply flushes as normal prose.
 */
export function createCoachReplyBuffer(): CoachReplyBuffer {
  let mode: "open" | "prose" | "hold" = "open";
  let pending = "";
  return {
    push(chunk: string): string {
      if (mode === "prose") return chunk;
      if (mode === "hold") return "";
      pending += chunk;
      const trimmed = pending.trimStart();
      if (!trimmed) return "";
      if (trimmed.startsWith("{")) {
        mode = "hold";
        return "";
      }
      mode = "prose";
      const flush = pending;
      pending = "";
      return flush;
    },
    isHolding(): boolean {
      return mode === "hold";
    },
  };
}

/** Flag off (or no buffer): the chunk goes straight through. */
export function visibleCoachChunk(
  coachActive: boolean,
  buffer: CoachReplyBuffer | null,
  chunk: string,
): string {
  if (!coachActive || !buffer) return chunk;
  return buffer.push(chunk);
}

/**
 * Learner-facing text for one coach reply.
 * A reply that starts with `{` becomes the bank question, or the fallback.
 * It never returns the card JSON.
 */
export async function resolveCoachAssistantReply(input: {
  modelText: string;
  courseId: string;
  loNumber: number;
  loadQuestion: (questionId: string) => Promise<BankQuestion | null>;
}): Promise<string> {
  if (!input.modelText.trimStart().startsWith("{")) return input.modelText;
  const card = parseQuestionCards(input.modelText)[0];
  if (!card) return QUESTION_CARD_FALLBACK;
  let question: BankQuestion | null = null;
  try {
    question = await input.loadQuestion(card.question_id);
  } catch (err) {
    console.error("sly question card lookup:", err);
    question = null;
  }
  const rendered = renderQuestionCard(card, question, input.loNumber);
  if (!rendered) return QUESTION_CARD_FALLBACK;
  return renderQuestionCardText(rendered);
}

/**
 * One bank row for this course and LO. Other courses, other LOs, and
 * correct answers are dropped.
 */
export async function loadBankQuestionForCard(
  supabase: SupabaseClient,
  questionId: string,
  courseId: string,
  loNumber: number,
): Promise<BankQuestion | null> {
  const { data, error } = await supabase
    .from("questions")
    .select("id, prompt, options, learning_objective, course_id")
    .eq("id", questionId)
    .eq("course_id", courseId)
    .maybeSingle();
  if (error || !data) return null;
  if (String(data.course_id) !== courseId) return null;
  if (loNumberFromLabel(data.learning_objective) !== loNumber) return null;
  const prompt = typeof data.prompt === "string" ? data.prompt : "";
  return {
    id: String(data.id),
    prompt,
    loNumber,
    options: data.options as BankQuestion["options"],
  };
}

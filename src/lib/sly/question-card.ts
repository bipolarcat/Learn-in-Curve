/**
 * Question cards (LIC-245, LIC-255).
 *
 * The model may only name a bank id. The app renders the real question.
 * A card block anywhere in the reply (start, middle, end, or inside a
 * ```json fence) is cut out. Prose around it stays. The saved reply is
 * that prose plus the rendered question, never the raw JSON.
 * A missing id, or an id from another course or LO, is a short fallback.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { loNumberFromLabel } from "@/lib/pmq/lo-number";
import { pfqLoNumber } from "@/lib/sly/mastery-job";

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

export type CoachDeliveryEvent = {
  type: "chunk" | "card";
  text: string;
};

type Segment =
  | { type: "prose"; text: string }
  | { type: "card"; questionId: string }
  | { type: "broken" };

function letter(index: number): string {
  return String.fromCharCode("A".charCodeAt(0) + index);
}

function findJsonObjectEnd(text: string, start: number): number | null {
  if (text[start] !== "{") return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\") {
        escape = true;
        continue;
      }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return null;
}

function readJsonStringEnd(text: string, quoteStart: number): number | null {
  let escape = false;
  for (let i = quoteStart + 1; i < text.length; i += 1) {
    const ch = text[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\") {
      escape = true;
      continue;
    }
    if (ch === '"') return i + 1;
  }
  return null;
}

const CARD_KEY = '"card"';
const ID_KEY = '"question_id"';

function cardAttemptStarted(partial: string): boolean {
  return /"card"/.test(partial) || /"question_id"/.test(partial);
}

/**
 * True while an unclosed `{...` can still become a question card.
 * A finished object is classified by JSON.parse instead.
 */
function mightBeQuestionCardPrefix(partial: string): boolean {
  if (!partial.startsWith("{")) return false;
  let i = 1;

  const skipSpace = () => {
    while (i < partial.length && /\s/.test(partial[i])) i += 1;
  };

  const keyName = (soFar: string): "card" | "id" | "partial" | "other" => {
    if (CARD_KEY.startsWith(soFar)) {
      return soFar.length < CARD_KEY.length ? "partial" : "card";
    }
    if (soFar.startsWith(CARD_KEY)) return "card";
    if (ID_KEY.startsWith(soFar)) {
      return soFar.length < ID_KEY.length ? "partial" : "id";
    }
    if (soFar.startsWith(ID_KEY)) return "id";
    return "other";
  };

  skipSpace();
  if (i >= partial.length) return true;

  let seenCard = false;
  let seenId = false;

  for (let keyN = 0; keyN < 2; keyN += 1) {
    skipSpace();
    if (i >= partial.length) return true;
    if (partial[i] === "}") return seenCard && seenId;
    if (partial[i] !== '"') return false;

    const keyEnd = readJsonStringEnd(partial, i);
    if (keyEnd == null) return keyName(partial.slice(i)) !== "other";
    const which = keyName(partial.slice(i, keyEnd));
    if (which === "other" || which === "partial") return false;
    if (which === "card" && seenCard) return false;
    if (which === "id" && seenId) return false;
    i = keyEnd;
    skipSpace();
    if (i >= partial.length) return true;
    if (partial[i] !== ":") return false;
    i += 1;
    skipSpace();
    if (i >= partial.length) return true;
    if (partial[i] !== '"') return false;
    const valueEnd = readJsonStringEnd(partial, i);
    if (valueEnd == null) {
      if (which === "card") {
        return '"question"'.startsWith(partial.slice(i));
      }
      return true;
    }
    let value: string;
    try {
      value = JSON.parse(partial.slice(i, valueEnd)) as string;
    } catch {
      return false;
    }
    if (typeof value !== "string") return false;
    if (which === "card") {
      if (value !== "question") return false;
      seenCard = true;
    } else {
      if (!value) return false;
      seenId = true;
    }
    i = valueEnd;
    skipSpace();
    if (i >= partial.length) return true;
    if (partial[i] === ",") {
      i += 1;
      continue;
    }
    if (partial[i] === "}") return seenCard && seenId;
    return false;
  }

  skipSpace();
  if (i >= partial.length) return true;
  return partial[i] === "}";
}

function classifyObject(slice: string): "card" | "attempt" | "other" {
  try {
    const parsed = JSON.parse(slice) as {
      card?: unknown;
      question_id?: unknown;
    };
    if (!parsed || typeof parsed !== "object") return "other";
    const hasCard = Object.prototype.hasOwnProperty.call(parsed, "card");
    const hasId = Object.prototype.hasOwnProperty.call(parsed, "question_id");
    if (!hasCard && !hasId) return "other";
    if (
      parsed.card === "question" &&
      typeof parsed.question_id === "string" &&
      parsed.question_id.length > 0
    ) {
      return "card";
    }
    return "attempt";
  } catch {
    return "other";
  }
}

function parseCardSlice(slice: string): string | null {
  if (classifyObject(slice) !== "card") return null;
  const parsed = JSON.parse(slice) as { question_id: string };
  return parsed.question_id;
}

type BraceRead =
  | { kind: "hold" }
  | { kind: "card"; end: number; questionId: string }
  | { kind: "broken"; end: number }
  | { kind: "text"; end: number };

function readBrace(text: string, start: number, complete: boolean): BraceRead {
  const end = findJsonObjectEnd(text, start);
  if (end == null) {
    const partial = text.slice(start);
    const possible = mightBeQuestionCardPrefix(partial);
    if (!complete && possible) return { kind: "hold" };
    if (complete && possible && cardAttemptStarted(partial)) {
      return { kind: "broken", end: text.length };
    }
    return { kind: "text", end: start + 1 };
  }
  const questionId = parseCardSlice(text.slice(start, end));
  if (questionId) return { kind: "card", end, questionId };
  if (classifyObject(text.slice(start, end)) === "attempt") {
    return { kind: "broken", end };
  }
  return { kind: "text", end };
}

function stripFenceLang(body: string): string {
  return body.replace(/^\s*json\b\s*/i, "");
}

type FenceRead =
  | { kind: "hold" }
  | { kind: "card"; end: number; questionId: string }
  | { kind: "broken"; end: number }
  | { kind: "skip"; end: number }
  | { kind: "text" };

function readFence(text: string, start: number, complete: boolean): FenceRead {
  const close = text.indexOf("```", start + 3);
  if (close === -1) {
    if (!complete) return { kind: "hold" };
    const body = stripFenceLang(text.slice(start + 3));
    const brace = body.indexOf("{");
    if (brace !== -1) {
      const parsed = readBrace(body, brace, true);
      if (parsed.kind === "card") {
        return { kind: "card", end: text.length, questionId: parsed.questionId };
      }
      if (parsed.kind === "broken") return { kind: "broken", end: text.length };
    }
    return { kind: "text" };
  }

  const body = stripFenceLang(text.slice(start + 3, close));
  const brace = body.indexOf("{");
  if (brace !== -1) {
    const parsed = readBrace(body, brace, true);
    if (parsed.kind === "card" && parsed.end <= body.length) {
      const questionId = parseCardSlice(body.slice(brace, parsed.end));
      if (questionId) {
        return { kind: "card", end: close + 3, questionId };
      }
    }
    if (
      parsed.kind === "broken" ||
      parsed.kind === "card" ||
      /"card"\s*:/.test(body) ||
      /"question_id"\s*:/.test(body)
    ) {
      return { kind: "broken", end: close + 3 };
    }
  }
  return { kind: "skip", end: close + 3 };
}

function scanCoachText(
  text: string,
  complete: boolean,
): { segments: Segment[]; held: boolean } {
  const segments: Segment[] = [];
  let i = 0;
  let proseStart = 0;

  const pushProse = (end: number) => {
    if (end > proseStart) {
      segments.push({ type: "prose", text: text.slice(proseStart, end) });
    }
    proseStart = end;
  };

  while (i < text.length) {
    if (text[i] === "`") {
      if (text.startsWith("```", i)) {
        const fence = readFence(text, i, complete);
        if (fence.kind === "hold") {
          pushProse(i);
          return { segments, held: true };
        }
        if (fence.kind === "card") {
          pushProse(i);
          segments.push({ type: "card", questionId: fence.questionId });
          i = fence.end;
          proseStart = i;
          continue;
        }
        if (fence.kind === "broken") {
          pushProse(i);
          segments.push({ type: "broken" });
          i = fence.end;
          proseStart = i;
          continue;
        }
        if (fence.kind === "skip") {
          i = fence.end;
          continue;
        }
        i += 1;
        continue;
      }
      const suffix = text.slice(i);
      if (!complete && (suffix === "`" || suffix === "``")) {
        pushProse(i);
        return { segments, held: true };
      }
      i += 1;
      continue;
    }

    if (text[i] === "{") {
      const brace = readBrace(text, i, complete);
      if (brace.kind === "hold") {
        pushProse(i);
        return { segments, held: true };
      }
      if (brace.kind === "card") {
        pushProse(i);
        segments.push({ type: "card", questionId: brace.questionId });
        i = brace.end;
        proseStart = i;
        continue;
      }
      if (brace.kind === "broken") {
        pushProse(i);
        segments.push({ type: "broken" });
        i = brace.end;
        proseStart = i;
        continue;
      }
      i = brace.end;
      continue;
    }

    i += 1;
  }

  pushProse(text.length);
  return { segments, held: false };
}

function leadingSafeProse(scan: {
  segments: Segment[];
  held: boolean;
}): { text: string; pending: boolean } {
  let text = "";
  for (const segment of scan.segments) {
    if (segment.type !== "prose") return { text, pending: true };
    text += segment.text;
  }
  return { text, pending: scan.held };
}

export function parseQuestionCards(text: string): QuestionCardInstruction[] {
  const { segments } = scanCoachText(text, true);
  const cards: QuestionCardInstruction[] = [];
  const seen = new Set<string>();
  for (const segment of segments) {
    if (segment.type !== "card") continue;
    if (seen.has(segment.questionId)) continue;
    seen.add(segment.questionId);
    cards.push({ card: "question", question_id: segment.questionId });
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
    // Blank line between options so Markdown renders one letter per paragraph
    // (LIC-276: options must not run together as one line).
    for (const option of card.options) {
      lines.push("");
      lines.push(`${option.key}. ${option.text}`);
    }
  }
  return lines.join("\n");
}

export type CoachReplyBuffer = {
  /** Prose safe to stream now. Empty while a card block is still held. */
  push(chunk: string): string;
  /** True while a card block is unfinished, or prose after one is still held. */
  isHolding(): boolean;
};

/**
 * Streams prose and holds from the first question-card block so the JSON
 * (and any ``` fence around it) is not sent. Prose after that block stays
 * held until the reply is resolved, so the card can be inserted in order.
 */
export function createCoachReplyBuffer(): CoachReplyBuffer {
  let raw = "";
  let emitted = "";
  let holding = false;
  return {
    push(chunk: string): string {
      raw += chunk;
      const leading = leadingSafeProse(scanCoachText(raw, false));
      holding = leading.pending;
      if (!leading.text.startsWith(emitted)) {
        holding = true;
        return "";
      }
      const fresh = leading.text.slice(emitted.length);
      emitted = leading.text;
      return fresh;
    },
    isHolding(): boolean {
      return holding;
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

async function renderCardText(input: {
  questionId: string;
  loNumber: number;
  loadQuestion: (questionId: string) => Promise<BankQuestion | null>;
}): Promise<{ text: string; shown: boolean }> {
  let question: BankQuestion | null = null;
  try {
    question = await input.loadQuestion(input.questionId);
  } catch (err) {
    console.error("sly question card lookup:", err);
    question = null;
  }
  const rendered = renderQuestionCard(
    { card: "question", question_id: input.questionId },
    question,
    input.loNumber,
  );
  if (!rendered) return { text: QUESTION_CARD_FALLBACK, shown: false };
  return { text: renderQuestionCardText(rendered), shown: true };
}

async function coachPieces(input: {
  modelText: string;
  loNumber: number;
  loadQuestion: (questionId: string) => Promise<BankQuestion | null>;
}): Promise<CoachDeliveryEvent[]> {
  const scan = scanCoachText(input.modelText, true);
  if (!scan.segments.some((segment) => segment.type !== "prose")) {
    return input.modelText
      ? [{ type: "chunk", text: input.modelText }]
      : [];
  }

  const pieces: CoachDeliveryEvent[] = [];
  for (const segment of scan.segments) {
    if (segment.type === "prose") {
      if (segment.text) pieces.push({ type: "chunk", text: segment.text });
      continue;
    }
    if (segment.type === "broken") {
      pieces.push({ type: "chunk", text: QUESTION_CARD_FALLBACK });
      continue;
    }
    const rendered = await renderCardText({
      questionId: segment.questionId,
      loNumber: input.loNumber,
      loadQuestion: input.loadQuestion,
    });
    pieces.push({
      type: rendered.shown ? "card" : "chunk",
      text: rendered.text,
    });
  }
  return pieces;
}

/**
 * Learner-facing reply for one coach turn.
 * Card JSON anywhere in the text becomes the bank question, or the fallback.
 * Prose around the card is kept. The raw JSON is never returned.
 */
export async function resolveCoachAssistantReply(input: {
  modelText: string;
  courseId: string;
  loNumber: number;
  loadQuestion: (questionId: string) => Promise<BankQuestion | null>;
}): Promise<string> {
  const delivery = await coachReplyDelivery({
    ...input,
    streamedProse: "",
  });
  return delivery.saved;
}

/**
 * Saved text plus the events still to send. `streamedProse` is the prefix
 * already given to the learner. When it is not a prefix of the saved text,
 * no extra events are returned: the caller replaces the bubble with `saved`.
 */
export async function coachReplyDelivery(input: {
  modelText: string;
  streamedProse: string;
  courseId: string;
  loNumber: number;
  loadQuestion: (questionId: string) => Promise<BankQuestion | null>;
}): Promise<{ saved: string; events: CoachDeliveryEvent[] }> {
  const pieces = await coachPieces(input);
  const saved = pieces.map((piece) => piece.text).join("");
  const streamed = input.streamedProse;
  if (!streamed) return { saved, events: pieces.filter((piece) => piece.text) };

  let skip = streamed;
  const events: CoachDeliveryEvent[] = [];
  for (const piece of pieces) {
    if (!skip) {
      if (piece.text) events.push(piece);
      continue;
    }
    if (piece.text.startsWith(skip)) {
      const rest = piece.text.slice(skip.length);
      skip = "";
      if (rest) events.push({ type: piece.type, text: rest });
      continue;
    }
    if (skip.startsWith(piece.text)) {
      skip = skip.slice(piece.text.length);
      continue;
    }
    return { saved, events: [] };
  }
  if (skip) return { saved, events: [] };
  return { saved, events };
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
  if (courseId === PFQ_COURSE_ID) {
    const { data, error } = await supabase
      .from("pfq_questions")
      .select("id, stem, items, options, objective, learning_outcome")
      .eq("id", questionId)
      .eq("active", true)
      .maybeSingle();
    if (error || !data) return null;
    const lo = pfqLoNumber(data.objective, data.learning_outcome);
    if (lo !== loNumber) return null;
    const stem = typeof data.stem === "string" ? data.stem.trim() : "";
    const items = Array.isArray(data.items)
      ? data.items.filter(
          (item): item is string => typeof item === "string" && item.trim().length > 0,
        )
      : [];
    const prompt = [stem, ...items.map((item, index) => `${index + 1}. ${item.trim()}`)]
      .filter(Boolean)
      .join("\n");
    return {
      id: String(data.id),
      prompt,
      loNumber,
      options: data.options as BankQuestion["options"],
    };
  }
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

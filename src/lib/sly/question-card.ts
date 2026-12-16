/**
 * Question cards (LIC-245).
 *
 * The model may only name a bank id. The app renders the real question.
 * A missing id, or an id from another LO, renders nothing.
 */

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

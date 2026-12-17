export type V4AnswerTone = "correct" | "wrong" | "neutral";

export type V4AnswerParts = {
  tone: V4AnswerTone;
  verdict: string;
  explanation: string;
};

/**
 * Splits an existing feedback sentence for display.
 * Does not decide whether the answer is right.
 */
export function splitAnswerFeedback(text: string): V4AnswerParts {
  const value = text.trim();
  const prefixed: { prefix: string; verdict: string; tone: V4AnswerTone }[] = [
    { prefix: "Correct - ", verdict: "Correct", tone: "correct" },
    { prefix: "Not quite - ", verdict: "Not quite", tone: "wrong" },
    { prefix: "Correct. ", verdict: "Correct", tone: "correct" },
    { prefix: "Not quite. ", verdict: "Not quite", tone: "wrong" },
  ];
  for (const item of prefixed) {
    if (value.startsWith(item.prefix)) {
      return {
        tone: item.tone,
        verdict: item.verdict,
        explanation: value.slice(item.prefix.length).trim(),
      };
    }
  }
  const partial = " correct. ";
  const at = value.indexOf(partial);
  if (at > 0) {
    return {
      tone: "neutral",
      verdict: value.slice(0, at + " correct.".length),
      explanation: value.slice(at + partial.length).trim(),
    };
  }
  return { tone: "neutral", verdict: value, explanation: "" };
}

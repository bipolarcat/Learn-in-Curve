/**
 * One real PMQ question for the public Sly demo (LIC-260).
 * Taken from the free-mock bank. The correct answer is not copied out.
 */

import {
  FREE_MOCK_QUESTIONS,
  type FreeMockMcq,
} from "@/content/free-mock-exam";

export type SlyDemoCard = {
  id: string;
  loNumber: number;
  prompt: string;
  options: { key: string; text: string }[];
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function slyDemoCard(): SlyDemoCard | null {
  const question = FREE_MOCK_QUESTIONS.find(
    (item): item is FreeMockMcq =>
      item.type === "mcq" || item.type === "scenario_mcq",
  );
  if (!question) return null;

  return {
    id: question.id,
    loNumber: question.lo_number,
    prompt: question.prompt,
    options: question.options.map((text, index) => ({
      key: LETTERS[index] ?? String(index + 1),
      text,
    })),
  };
}

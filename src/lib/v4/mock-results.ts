import { PMQ_LO_TITLES } from "@/lib/pmq/constants";
import { loNumberFromLabel } from "@/lib/pmq/lo-number";
import { PFQ_OBJECTIVES } from "@/lib/pfq/outcomes";

export type MarksLostRow = {
  loNumber: number;
  label: string;
  lost: number;
  href: string;
};

export type WhyRightRow = {
  questionId: string;
  loNumber: number | null;
  explanation: string;
};

export type QuestionLoMeta = {
  id: string;
  learningObjective: string | null;
  explanation: string | null;
  marks: number;
};

export function marksLostByLo(input: {
  items: Array<{
    questionId: string;
    score: number;
    marks: number;
    loNumber: number | null;
  }>;
  loHref: (loNumber: number) => string;
  unit: "LO" | "Objective";
  topicName?: (loNumber: number) => string | null;
}): { rows: MarksLostRow[]; totalLost: number } {
  const byLo = new Map<number, number>();
  let totalLost = 0;
  for (const item of input.items) {
    const lost = Math.max(0, item.marks - item.score);
    if (lost <= 0) continue;
    totalLost += lost;
    const lo = item.loNumber;
    if (lo == null) continue;
    byLo.set(lo, (byLo.get(lo) ?? 0) + lost);
  }
  const rows = [...byLo.entries()]
    .map(([loNumber, lost]) => ({
      loNumber,
      lost,
      label: input.topicName?.(loNumber) || `${input.unit} ${loNumber}`,
      href: input.loHref(loNumber),
    }))
    .sort((a, b) => b.lost - a.lost || a.loNumber - b.loNumber);
  return { rows, totalLost };
}

export function whyItsRight(
  items: Array<{
    questionId: string;
    loNumber: number | null;
    explanation: string | null | undefined;
    missed: boolean;
  }>,
): WhyRightRow[] {
  const out: WhyRightRow[] = [];
  for (const item of items) {
    const explanation = item.explanation?.trim();
    if (!explanation) continue;
    if (!item.missed) continue;
    out.push({
      questionId: item.questionId,
      loNumber: item.loNumber,
      explanation,
    });
  }
  return out;
}

export function loFromMeta(meta: QuestionLoMeta | undefined): number | null {
  return loNumberFromLabel(meta?.learningObjective ?? null);
}

export function pmqTopicName(loNumber: number): string | null {
  return PMQ_LO_TITLES[loNumber] ?? null;
}

export function pfqTopicName(loNumber: number): string | null {
  return PFQ_OBJECTIVES.find((row) => row.objective === loNumber)?.title ?? null;
}

export function paperHasNoAnswers(
  answers: Array<string | Record<string, string> | null | undefined>,
): boolean {
  return answers.length > 0 && answers.every((answer) => answer == null || answer === "");
}

/**
 * Copy helpers for the v4 public plans and free mocks (LIC-258).
 * Feature lines are the plan's own value plus label, same as today's cards.
 * Prices are never assembled here.
 */

export function advertisedFeatureLine(feature: {
  value?: string;
  label: string;
}): string {
  return feature.value ? `${feature.value} ${feature.label}` : feature.label;
}

export function freeMockSupportLine(exam: {
  examId: string;
  mark: string;
  questionCount: number;
  breakdownNoun: string;
}): string {
  if (exam.examId === "apm-pmq") {
    return `${exam.questionCount} questions in the real PMQ styles: multiple choice, scenario and select-from-list. Finish to see your score by learning outcome.`;
  }
  return `${exam.questionCount} questions in the real ${exam.mark} styles. Finish to see your score by ${exam.breakdownNoun}.`;
}

export function freeMockHeadline(exam: {
  examId: string;
  mark: string;
}): { lead: string; accent: string } {
  if (exam.examId === "pmp") {
    return { lead: "Free PMI PMP", accent: "mock exam" };
  }
  return { lead: `Free APM ${exam.mark}`, accent: "mock exam" };
}

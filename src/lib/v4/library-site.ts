/**
 * v4 public Library (LIC-259). Labels and marks for the flag-on pages.
 * Flag off keeps the cream Shelf copy in the library components.
 * Marks are short labels, never a pass rate an article does not state.
 */

import type { LibraryGroup } from "@/content/library";

export const V4_LIBRARY_INTRO =
  "Plain-English guides to the APM PMQ: the exam, how to revise, and every syllabus topic.";

export const V4_LIBRARY_MOCK_TITLE = "Where would you score today?";

export const V4_LIBRARY_MOCK_BUTTON = "Take the free mock";

export const V4_LIBRARY_FILTERS = [
  { id: "all", label: "All" },
  { id: "exam-prep", label: "Exam guides" },
  { id: "choosing", label: "Comparisons" },
  { id: "syllabus", label: "Syllabus topics" },
] as const;

export type V4LibraryFilterId = (typeof V4_LIBRARY_FILTERS)[number]["id"];

export type V4LibraryCard = {
  slug: string;
  title: string;
  answerFirst: string;
  group: LibraryGroup;
  loNumber?: number;
};

const EXAM_GUIDE_MARKS: Record<string, string> = {
  "apm-pmq-pass-mark": "?",
  "how-hard-is-apm-pmq": "?",
  "apm-pmq-exam-format": "PMQ",
  "how-long-to-revise-for-apm-pmq": "Time",
  "is-apm-pmq-worth-it": "Yes",
  "how-to-answer-apm-pmq-exam-questions": "Write",
};

export function v4LibraryCategoryLabel(group: LibraryGroup): string {
  const match = V4_LIBRARY_FILTERS.find((filter) => filter.id === group);
  return match ? match.label : "Guides";
}

/** Peach, forest, sage, in that order, for the visible card index. */
export function v4LibraryTile(index: number): 0 | 1 | 2 {
  const slot = ((index % 3) + 3) % 3;
  return slot as 0 | 1 | 2;
}

export function v4LibraryCardMark(
  page: Pick<V4LibraryCard, "slug" | "group" | "loNumber">,
): string {
  if (page.group === "choosing") return "vs";
  if (page.group === "syllabus") {
    return page.loNumber != null ? `LO${page.loNumber}` : "LO";
  }
  return EXAM_GUIDE_MARKS[page.slug] ?? "PMQ";
}

const WORDS_PER_MINUTE = 200;

/** Reading time from the words already on the page. At least one minute. */
export function libraryReadMinutes(parts: string[]): number {
  const words = parts
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (words === 0) return 1;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

export function libraryReadLabel(minutes: number): string {
  const count = Math.max(1, Math.round(minutes));
  return count === 1 ? "1 minute read" : `${count} minute read`;
}

export function formatLibraryUpdated(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

export function libraryMatchesQuery(
  page: Pick<V4LibraryCard, "title" | "answerFirst" | "group">,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    page.title.toLowerCase().includes(q) ||
    page.answerFirst.toLowerCase().includes(q) ||
    v4LibraryCategoryLabel(page.group).toLowerCase().includes(q)
  );
}

export function libraryMockAsideCopy(questionCount: number): string {
  return `${questionCount} free questions. Your score by learning outcome at the end.`;
}

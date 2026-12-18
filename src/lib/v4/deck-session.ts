/**
 * Mistakes deck session (LIC-269).
 *
 * The queue is local. The server due count updates when a retry is saved,
 * so the two can disagree until the next card. The line the learner reads
 * is the number of cards still open in this session.
 */

export function deckCardKey(question: { kind: string; id: string }): string {
  return `${question.kind}:${question.id}`;
}

export function advanceDeckQueue<T>(queue: readonly T[]): T[] {
  return queue.slice(1);
}

/** Cards after the one on screen. Hidden when this is the last card. */
export function moreInThisSession(queueLength: number): number | null {
  if (queueLength <= 1) return null;
  return queueLength - 1;
}

export function deckDueLine(input: {
  queueLength: number;
  dueCount: number;
}): string {
  if (input.queueLength > 0) {
    return `${input.queueLength} due now.`;
  }
  if (input.dueCount > 0) {
    return "0 due now. Cards missed in this session come back on their next due date.";
  }
  return "Nothing due. Missed quiz and mock questions land here.";
}

/**
 * Chat history vs a turn still on screen (LIC-271).
 *
 * Opening Sly loads saved messages and may also send a page-help prompt.
 * The prompt waits until that open's load has settled or failed.
 * A late history response keeps a pending question and a streaming reply.
 */

export type TutorHistoryStatus = "idle" | "loading" | "settled" | "failed";

export type TutorHistoryMessage = {
  id: string;
};

/** Optimistic ids from the tutor panel. Saved rows use server ids. */
export function isLiveTutorMessage(id: string): boolean {
  return (
    id.startsWith("pending-user-") || id.startsWith("pending-assistant-")
  );
}

/**
 * Saved rows come from the server. Messages still pending or streaming
 * stay, in the order they already had, after the saved rows.
 */
export function mergeTutorHistory<T extends TutorHistoryMessage>(
  history: readonly T[],
  current: readonly T[],
): T[] {
  const savedIds = new Set(history.map((message) => message.id));
  const live = current.filter(
    (message) => isLiveTutorMessage(message.id) && !savedIds.has(message.id),
  );
  return [...history, ...live];
}

/**
 * True when this tap should send. A loading or idle history does not.
 * A failed load does: the learner still gets the prompt.
 * `alreadySentNonce` blocks a second send of the same tap.
 */
export function pageHelpCanSend(input: {
  active: boolean;
  expanded: boolean;
  chatLocked: boolean;
  launched: boolean;
  nonce: number;
  alreadySentNonce: number | null;
  historyStatus: TutorHistoryStatus;
}): boolean {
  if (!input.active || !input.expanded || input.chatLocked || !input.launched) {
    return false;
  }
  if (input.alreadySentNonce === input.nonce) return false;
  return input.historyStatus === "settled" || input.historyStatus === "failed";
}

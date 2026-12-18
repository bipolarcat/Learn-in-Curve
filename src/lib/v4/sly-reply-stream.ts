/**
 * True while a signed-in Sly reply is streaming. The shell must not
 * `router.refresh()` during that, because a refresh replaces the page tree.
 */

let depth = 0;
const listeners = new Set<(streaming: boolean) => void>();

function notify() {
  const streaming = depth > 0;
  for (const listener of listeners) listener(streaming);
}

export function beginSlyReplyStream() {
  depth += 1;
  if (depth === 1) notify();
}

export function endSlyReplyStream() {
  depth = Math.max(0, depth - 1);
  if (depth === 0) notify();
}

export function isSlyReplyStreaming(): boolean {
  return depth > 0;
}

export function subscribeSlyReplyStream(
  listener: (streaming: boolean) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

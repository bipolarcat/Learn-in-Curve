/**
 * A saved quiz, mock or retry must still succeed if the Mistakes deck
 * sync fails afterwards. The sync is best-effort.
 */
export async function settleMistakesDeckWork(
  work: () => Promise<void>,
): Promise<void> {
  try {
    await work();
  } catch (error) {
    console.error("mistakes deck refresh failed:", error);
  }
}

/**
 * Old misses are copied in once, the first time a course has no deck rows.
 * Any later visit only reads, so the Practice tab can stay in the router cache.
 * A failed count (`null`) does not sync.
 */
export function shouldBackfillMistakesDeck(rowCount: number | null): boolean {
  return rowCount === 0;
}

/** Sync once when this course has no deck rows. Does not revalidate. */
export async function backfillMistakesDeckIfEmpty(input: {
  rowCount: number | null;
  sync: () => Promise<unknown>;
}): Promise<boolean> {
  if (!shouldBackfillMistakesDeck(input.rowCount)) return false;
  try {
    await input.sync();
  } catch (error) {
    console.error("mistakes deck backfill failed:", error);
  }
  return true;
}

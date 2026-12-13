/**
 * Per-stage done flags from section_progress (LIC-221).
 * Count-based pies stay on getLoReachedCountFromProgress / getPfqReachedCountFromProgress.
 */

export type StageProgressSignals = {
  orient_reached_at?: string | null;
  learn_reached_at?: string | null;
  apply_reached_at?: string | null;
  quiz_completed_at?: string | null;
  completed_at?: string | null;
};

export type StageDoneFlags = readonly [
  boolean,
  boolean,
  boolean,
  boolean,
  boolean,
];

export function stageDoneFlagsFromProgress(
  row: StageProgressSignals | null | undefined,
): StageDoneFlags {
  return [
    Boolean(row?.orient_reached_at),
    Boolean(row?.learn_reached_at),
    Boolean(row?.apply_reached_at),
    Boolean(row?.quiz_completed_at),
    Boolean(row?.completed_at),
  ];
}

/** First stage whose signal is missing. All done: last stage (Lock in). */
export function firstMissingStageIndex(done: readonly boolean[]): number {
  const i = done.findIndex((flag) => !flag);
  if (i < 0) return Math.max(0, done.length - 1);
  return i;
}

/**
 * Mistakes deck schedule (LIC-222). Pure helpers plus sync merge.
 *
 * Due again 1, 3 and 7 days after a miss. Two correct in a row clears.
 * A miss resets the streak and the schedule.
 */

export const DECK_INTERVAL_DAYS = [1, 3, 7] as const;
export const DECK_CLEAR_STREAK = 2;

export type DeckCourse = "pmq" | "pfq";

export type DeckSchedule = {
  lastMissedAt: Date;
  nextDueAt: Date;
  correctStreak: number;
  clearedAt: Date | null;
};

export type DeckMiss = {
  course: DeckCourse;
  questionId: string;
  missedAt: Date;
};

export type DeckRow = {
  course: DeckCourse;
  questionId: string;
  firstMissedAt: Date;
  lastMissedAt: Date;
  nextDueAt: Date;
  correctStreak: number;
  clearedAt: Date | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function addUtcDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * DAY_MS);
}

export function scheduleAfterMiss(missedAt: Date): DeckSchedule {
  return {
    lastMissedAt: missedAt,
    nextDueAt: addUtcDays(missedAt, DECK_INTERVAL_DAYS[0]),
    correctStreak: 0,
    clearedAt: null,
  };
}

export function scheduleAfterCorrect(
  state: DeckSchedule,
  reviewedAt: Date,
): DeckSchedule {
  const streak = state.correctStreak + 1;
  if (streak >= DECK_CLEAR_STREAK) {
    return {
      lastMissedAt: state.lastMissedAt,
      nextDueAt: reviewedAt,
      correctStreak: streak,
      clearedAt: reviewedAt,
    };
  }
  const days = DECK_INTERVAL_DAYS[streak] ?? DECK_INTERVAL_DAYS[2];
  return {
    lastMissedAt: state.lastMissedAt,
    nextDueAt: addUtcDays(state.lastMissedAt, days),
    correctStreak: streak,
    clearedAt: null,
  };
}

/**
 * Re-sync of the same historical miss must not reset the schedule.
 * A later miss (new quiz or mock) resets like a live miss.
 */
export function mergeIncomingMiss(
  existing: DeckRow | null,
  incoming: DeckMiss,
): { row: DeckRow; changed: boolean } {
  const next = scheduleAfterMiss(incoming.missedAt);
  if (!existing) {
    return {
      row: {
        course: incoming.course,
        questionId: incoming.questionId,
        firstMissedAt: incoming.missedAt,
        ...next,
      },
      changed: true,
    };
  }

  if (existing.clearedAt && incoming.missedAt > existing.clearedAt) {
    return {
      row: {
        ...existing,
        ...next,
        firstMissedAt: existing.firstMissedAt,
      },
      changed: true,
    };
  }

  if (incoming.missedAt > existing.lastMissedAt) {
    return {
      row: {
        ...existing,
        ...next,
        firstMissedAt: existing.firstMissedAt,
      },
      changed: true,
    };
  }

  return { row: existing, changed: false };
}

export function isDue(row: DeckRow, now: Date): boolean {
  if (row.clearedAt) return false;
  return row.nextDueAt.getTime() <= now.getTime();
}

export function upsertDeckRows(
  existing: DeckRow[],
  misses: DeckMiss[],
): { rows: DeckRow[]; inserted: number; updated: number } {
  const map = new Map<string, DeckRow>();
  for (const row of existing) {
    map.set(`${row.course}:${row.questionId}`, row);
  }
  let inserted = 0;
  let updated = 0;
  const ordered = [...misses].sort(
    (a, b) => a.missedAt.getTime() - b.missedAt.getTime(),
  );
  for (const miss of ordered) {
    const key = `${miss.course}:${miss.questionId}`;
    const { row, changed } = mergeIncomingMiss(map.get(key) ?? null, miss);
    if (!map.has(key)) inserted += 1;
    else if (changed) updated += 1;
    map.set(key, row);
  }
  return { rows: [...map.values()], inserted, updated };
}

export function starterLastQuizMisses<T extends { attemptedAt: Date }>(
  attempts: T[],
  pickKey: (row: T) => string,
): T[] {
  if (attempts.length === 0) return [];
  const latest = attempts.reduce((a, b) =>
    a.attemptedAt >= b.attemptedAt ? a : b,
  );
  const key = pickKey(latest);
  return attempts.filter((row) => pickKey(row) === key);
}

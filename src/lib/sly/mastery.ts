/**
 * Learner LO mastery (LIC-245).
 *
 * Bands, approved by Sim: Not started under 3 items, Weak below 50,
 * Shaky 50 to 74, Strong 75 and over. Score is the rounded percent correct.
 *
 * The writer touches only `learner_lo_mastery`. It never updates quiz,
 * mock, recall, or any other existing table.
 */

export const MASTERY_MIN_ITEMS = 3;

/** Skip a repeat mastery job while the newest row is under 15 minutes old. */
export const MASTERY_REFRESH_MS = 15 * 60 * 1000;

/**
 * True when `computed_at` is under 15 minutes old.
 * No row, a bad timestamp, or 15 minutes and older means the job should run.
 */
export function masteryComputedAtIsFresh(
  computedAt: string | null | undefined,
  nowMs: number,
): boolean {
  if (computedAt == null || computedAt === "") return false;
  const then = Date.parse(computedAt);
  if (!Number.isFinite(then)) return false;
  const age = nowMs - then;
  return age >= 0 && age < MASTERY_REFRESH_MS;
}

export type MasteryBand = "not_started" | "weak" | "shaky" | "strong";

/**
 * `sly` is a Fix my weakest LO answer (LIC-246). It is counted in
 * `quiz_count` so the stored check (quiz + mock + recall = item_count)
 * still holds. The answer rows live in `sly_session_answers`.
 */
export type MasterySource = "quiz" | "mock" | "recall" | "sly";

export type MasteryAnswer = {
  courseId: string;
  loNumber: number;
  correct: boolean;
  source: MasterySource;
};

export type MasteryRow = {
  courseId: string;
  loNumber: number;
  itemCount: number;
  correctCount: number;
  quizCount: number;
  mockCount: number;
  recallCount: number;
  score: number;
  band: MasteryBand;
};

/** AI Pro, legacy Sly, and existing Sly Solo purchasers. Trial start is LIC-243. */
export function shouldBackfillSlyProfile(
  feature: string | null | undefined,
): boolean {
  return (
    feature === "ai_pro" || feature === "sly_solo" || feature === "ai_tutor"
  );
}

export function masteryJobShouldRun(
  v4Sly: boolean,
  feature: string | null | undefined,
): boolean {
  return v4Sly && shouldBackfillSlyProfile(feature);
}

export function masteryScore(correctCount: number, itemCount: number): number {
  if (itemCount <= 0) return 0;
  return Math.round((100 * correctCount) / itemCount);
}

export function masteryBand(itemCount: number, score: number): MasteryBand {
  if (itemCount < MASTERY_MIN_ITEMS) return "not_started";
  if (score < 50) return "weak";
  if (score <= 74) return "shaky";
  return "strong";
}

export function aggregateMastery(answers: MasteryAnswer[]): MasteryRow[] {
  const byKey = new Map<
    string,
    {
      courseId: string;
      loNumber: number;
      itemCount: number;
      correctCount: number;
      quizCount: number;
      mockCount: number;
      recallCount: number;
    }
  >();

  for (const answer of answers) {
    if (!answer.courseId) continue;
    if (!Number.isInteger(answer.loNumber) || answer.loNumber < 1) continue;
    const key = `${answer.courseId}:${answer.loNumber}`;
    const entry = byKey.get(key) ?? {
      courseId: answer.courseId,
      loNumber: answer.loNumber,
      itemCount: 0,
      correctCount: 0,
      quizCount: 0,
      mockCount: 0,
      recallCount: 0,
    };
    entry.itemCount += 1;
    if (answer.correct) entry.correctCount += 1;
    if (answer.source === "quiz" || answer.source === "sly") entry.quizCount += 1;
    else if (answer.source === "mock") entry.mockCount += 1;
    else entry.recallCount += 1;
    byKey.set(key, entry);
  }

  return [...byKey.values()]
    .map((entry) => {
      const score = masteryScore(entry.correctCount, entry.itemCount);
      return {
        ...entry,
        score,
        band: masteryBand(entry.itemCount, score),
      };
    })
    .sort((a, b) =>
      a.courseId === b.courseId
        ? a.loNumber - b.loNumber
        : a.courseId.localeCompare(b.courseId),
    );
}

export type MasteryWriteClient = {
  from: (table: string) => {
    upsert: (
      rows: unknown,
      options?: { onConflict?: string },
    ) => Promise<{ error: { message: string } | null }>;
  };
};

/**
 * Upsert mastery rows. The only table this function names is
 * `learner_lo_mastery`.
 */
export async function writeLearnerMastery(
  db: MasteryWriteClient,
  userId: string,
  rows: MasteryRow[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const payload = rows.map((row) => ({
    user_id: userId,
    course_id: row.courseId,
    lo_number: row.loNumber,
    item_count: row.itemCount,
    correct_count: row.correctCount,
    quiz_count: row.quizCount,
    mock_count: row.mockCount,
    recall_count: row.recallCount,
    score: row.score,
    band: row.band,
    computed_at: new Date().toISOString(),
  }));
  const { error } = await db.from("learner_lo_mastery").upsert(payload, {
    onConflict: "user_id,course_id,lo_number",
  });
  if (error) throw new Error(error.message);
  return rows.length;
}

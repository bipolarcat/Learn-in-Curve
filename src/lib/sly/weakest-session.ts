/**
 * Fix my weakest LO (LIC-246). Pure session rules. No database.
 *
 * Five steps: plan, warm-up recall, retry the misses (hint, then
 * explanation), fresh check of 2 unseen questions, summary. The session
 * ends at the summary or at 10 minutes. Leaving early still counts.
 *
 * Every question is a real bank id. A second miss on the same question
 * in this session is the one that carries the misconception and the LO
 * link. The server action writes misses to mistakes_deck.
 *
 * Trial gating waits on LIC-243. Until a trial exists, callers use the
 * existing Sly entitlement (AI Pro and legacy Sly), never Starter or Pro.
 */

import type { MasteryBand } from "@/lib/sly/mastery";

export const WEAKEST_SESSION_KIND = "fix_weakest";
export const WEAKEST_SESSION_HREF = "/dashboard/sly/session";
/** Kept so old callers still compile. Sessions no longer time out. */
export const WEAKEST_SESSION_LIMIT_MS = 10 * 60 * 1000;
export const WARMUP_COUNT = 3;
export const FRESH_COUNT = 2;

export function practiceTitle(topic: string): string {
  const name = topic.trim() || "This topic";
  return `${name}: quick practice`;
}

export function sessionScoreLine(correct: number, total: number): string {
  return `You got ${correct} of ${total} right`;
}

export function sessionDeckLine(added: number): string | null {
  if (added <= 0) return null;
  return added === 1
    ? "1 question added to your Mistakes deck"
    : `${added} questions added to your Mistakes deck`;
}

function firstSentences(text: string, count: number): string {
  const parts = text.trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.slice(0, count).join(" ");
}

export type SessionStep = "warmup" | "retry" | "fresh";

export type SessionAnswer = {
  questionId: string;
  step: SessionStep;
  correct: boolean;
};

export type SessionPlanIds = {
  warmupIds: string[];
  freshIds: string[];
};

export type SessionMisconception = {
  myth: string;
  reality: string;
};

export type SessionFeedback = {
  correct: boolean;
  verdict: string;
  detail: string;
  misconception: SessionMisconception | null;
  loHref: string | null;
  loLabel: string | null;
};

export type WeakestLoRow = {
  loNumber: number;
  score: number;
  band: MasteryBand;
  itemCount: number;
};

export type SessionPhase =
  | { kind: "plan" }
  | {
      kind: "question";
      step: SessionStep;
      questionId: string;
      index: number;
      total: number;
    }
  | { kind: "hold"; step: SessionStep; questionId: string }
  | { kind: "summary"; timedOut: boolean };

const BAND_RANK: Record<MasteryBand, number> = {
  weak: 0,
  shaky: 1,
  not_started: 2,
  strong: 3,
};

export function bandLabel(band: MasteryBand): string {
  if (band === "not_started") return "Not started";
  if (band === "weak") return "Weak";
  if (band === "shaky") return "Shaky";
  return "Strong";
}

/** Weak first, then shaky, then not started, then strong. Lowest score wins a tie. */
export function orderWeakLos<T extends WeakestLoRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const band = BAND_RANK[a.band] - BAND_RANK[b.band];
    if (band !== 0) return band;
    if (a.score !== b.score) return a.score - b.score;
    return a.loNumber - b.loNumber;
  });
}

export function pickWeakestLo<T extends WeakestLoRow>(rows: T[]): T | null {
  return orderWeakLos(rows)[0] ?? null;
}

function unique(ids: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * Warm-up prefers questions the learner has already missed, then unseen
 * ones. The fresh check prefers unseen questions that were not in the
 * warm-up. If the bank is short, later slots use whatever is left.
 */
export function buildSessionPlan(input: {
  questionIds: string[];
  missedIds: string[];
  seenIds: string[];
}): SessionPlanIds {
  const pool = unique(input.questionIds);
  const poolSet = new Set(pool);
  const missed = unique(input.missedIds).filter((id) => poolSet.has(id));
  const missedSet = new Set(missed);
  const seen = new Set(
    unique(input.seenIds).filter((id) => poolSet.has(id)),
  );
  const unseen = pool.filter((id) => !seen.has(id) && !missedSet.has(id));
  const rest = pool.filter((id) => !missedSet.has(id) && seen.has(id));

  const warmupIds: string[] = [];
  for (const id of [...missed, ...unseen, ...rest]) {
    if (warmupIds.length >= WARMUP_COUNT) break;
    warmupIds.push(id);
  }

  const used = new Set(warmupIds);
  const freshIds: string[] = [];
  const freshPool = [
    ...unseen.filter((id) => !used.has(id)),
    ...pool.filter((id) => !used.has(id)),
  ];
  for (const id of freshPool) {
    if (freshIds.length >= FRESH_COUNT) break;
    if (freshIds.includes(id)) continue;
    freshIds.push(id);
  }
  return { warmupIds, freshIds };
}

export function sessionOutline(plan: SessionPlanIds): string[] {
  const lines = ["A short plan for this topic"];
  if (plan.warmupIds.length === 1) {
    lines.push("Warm-up recall: 1 question from memory");
  } else if (plan.warmupIds.length > 1) {
    lines.push(
      `Warm-up recall: ${plan.warmupIds.length} questions from memory`,
    );
  }
  if (plan.warmupIds.length > 0) {
    lines.push("Retry any misses, with a hint first");
  }
  if (plan.freshIds.length === 1) {
    lines.push("A fresh check: 1 question you have not seen");
  } else if (plan.freshIds.length > 1) {
    lines.push(
      `A fresh check: ${plan.freshIds.length} questions you have not seen`,
    );
  }
  lines.push("A summary of your score before and after");
  return lines;
}

export function retryQueue(
  warmupIds: string[],
  answers: SessionAnswer[],
): string[] {
  const warmup = answers.filter((answer) => answer.step === "warmup");
  return warmupIds.filter((id) => {
    const answer = warmup.find((item) => item.questionId === id);
    return answer != null && !answer.correct;
  });
}

export function sessionPosition(input: {
  begun: boolean;
  hold: boolean;
  warmupIds: string[];
  freshIds: string[];
  answers: SessionAnswer[];
  elapsedMs: number;
  limitMs?: number;
}): SessionPhase {
  void input.elapsedMs;
  void input.limitMs;
  if (!input.begun) {
    // Old open sessions that never pressed Start still open on question 1.
    input = { ...input, begun: true };
  }
  if (input.hold && input.answers.length > 0) {
    const last = input.answers[input.answers.length - 1];
    return { kind: "hold", step: last.step, questionId: last.questionId };
  }

  const warmupAnswers = input.answers.filter((answer) => answer.step === "warmup");
  if (warmupAnswers.length < input.warmupIds.length) {
    return {
      kind: "question",
      step: "warmup",
      questionId: input.warmupIds[warmupAnswers.length],
      index: warmupAnswers.length,
      total: input.warmupIds.length,
    };
  }

  const retries = retryQueue(input.warmupIds, input.answers);
  const retryAnswers = input.answers.filter((answer) => answer.step === "retry");
  if (retryAnswers.length < retries.length) {
    return {
      kind: "question",
      step: "retry",
      questionId: retries[retryAnswers.length],
      index: retryAnswers.length,
      total: retries.length,
    };
  }

  const freshAnswers = input.answers.filter((answer) => answer.step === "fresh");
  if (freshAnswers.length < input.freshIds.length) {
    return {
      kind: "question",
      step: "fresh",
      questionId: input.freshIds[freshAnswers.length],
      index: freshAnswers.length,
      total: input.freshIds.length,
    };
  }

  return { kind: "summary", timedOut: false };
}

export function priorMissCount(
  answers: SessionAnswer[],
  questionId: string,
): number {
  return answers.filter(
    (answer) => answer.questionId === questionId && !answer.correct,
  ).length;
}

/**
 * First sentence of the explanation, when there is a second sentence to
 * keep back. A one-line explanation stays hidden so the hint is not the
 * whole answer.
 */
export function sessionHint(explanation: string): string {
  const text = explanation.trim();
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (parts.length >= 2 && parts[0].length > 0 && parts[0].length <= 180) {
    return parts[0];
  }
  return "Rule out the option that says the opposite of the definition.";
}

export function sessionFeedback(input: {
  correct: boolean;
  step: SessionStep;
  priorMisses: number;
  explanation: string;
  misconception: SessionMisconception | null;
  loHref: string;
  loLabel: string;
}): SessionFeedback {
  if (input.correct) {
    const why = firstSentences(input.explanation, 1);
    return {
      correct: true,
      verdict: why ? `Right. ${why}` : "Right.",
      detail: "",
      misconception: null,
      loHref: null,
      loLabel: null,
    };
  }
  const why = firstSentences(input.explanation, 2);
  return {
    correct: false,
    verdict: why ? `Wrong. ${why}` : "Wrong.",
    detail: "",
    misconception: null,
    loHref: null,
    loLabel: null,
  };
}

export function comebackLine(anyMiss: boolean, band: MasteryBand): string {
  if (anyMiss) {
    return "Come back tomorrow. The misses are in your Mistakes deck.";
  }
  if (band === "strong") {
    return "You're in good shape on this topic. Sly will bring it back if it slips.";
  }
  return "Come back in 3 days for another short check.";
}

export function formatSessionClock(msLeft: number): string {
  const total = Math.max(0, Math.ceil(msLeft / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function anySessionMiss(answers: SessionAnswer[]): boolean {
  return answers.some((answer) => !answer.correct);
}

/** Fresh-check tally for the session summary event. */
export function freshCheckCounts(answers: SessionAnswer[]): {
  correct: number;
  total: number;
} {
  const fresh = answers.filter((answer) => answer.step === "fresh");
  return {
    correct: fresh.filter((answer) => answer.correct).length,
    total: fresh.length,
  };
}

export type SessionOption = {
  value: string;
  label: string;
};

/** Shared facts for session events. Not shown as extra copy. */
export type WeakestSessionFacts = {
  course: "pmq" | "pfq";
  loNumber: number;
  bandKey: MasteryBand;
  startedAt: string;
};

export type WeakestSessionView =
  | { ok: false; error: string }
  | ({
      ok: true;
      sessionId: string;
      step: "plan";
      loLabel: string;
      scoreBefore: number;
      bandLabel: string;
      outline: string[];
      endsAt: string;
    } & WeakestSessionFacts)
  | ({
      ok: true;
      sessionId: string;
      step: SessionStep;
      index: number;
      total: number;
      questionId: string;
      prompt: string;
      options: SessionOption[];
      hint: string | null;
      endsAt: string;
      practiceTitle: string;
      correctValue: string | null;
      feedback: SessionFeedback | null;
    } & WeakestSessionFacts)
  | ({
      ok: true;
      sessionId: string;
      step: "summary";
      loLabel: string;
      scoreBefore: number;
      scoreAfter: number;
      bandBefore: string;
      bandAfter: string;
      comeback: string;
      loHref: string;
      status: "completed" | "left_early";
      timedOut: boolean;
      checkCorrect: number;
      checkTotal: number;
      rightCount: number;
      askedCount: number;
      deckAdded: number;
      /** Model credits for this card session. Zero: the cards are not a model call. */
      creditsUsed: number;
    } & WeakestSessionFacts);

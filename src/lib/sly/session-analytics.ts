/**
 * Which Sly session events a view change should fire (LIC-250).
 * The component sends them only when analytics consent is granted.
 * Properties never include question text or the learner's words.
 */

import {
  WEAKEST_SESSION_HREF,
  type WeakestSessionView,
} from "@/lib/sly/weakest-session";

export const SLY_ENTRY_POINTS = ["dashboard", "sly", "tutor"] as const;
export type SlyEntryPoint = (typeof SLY_ENTRY_POINTS)[number];

export function slyEntryPoint(value: unknown): SlyEntryPoint {
  if (value === "sly" || value === "tutor" || value === "dashboard") return value;
  return "dashboard";
}

export function weakestSessionHref(from: SlyEntryPoint): string {
  return `${WEAKEST_SESSION_HREF}?from=${from}`;
}

export type SlyCapture =
  | {
      name: "sly_session_started";
      props: {
        type: "fix_weakest";
        course: "pmq" | "pfq";
        lo_id: number;
        entry_point: SlyEntryPoint;
        band_before: string;
      };
    }
  | {
      name: "sly_card_answered";
      props: {
        question_id: string;
        correct: boolean;
        attempt: 1 | 2;
        hint_shown: boolean;
      };
    }
  | {
      name: "sly_session_completed";
      props: {
        duration_s: number;
        check_correct: number;
        check_total: number;
        score_before: number;
        score_after: number;
        credits_used: number;
      };
    }
  | {
      name: "sly_session_abandoned";
      props: {
        step_reached: string;
        duration_s: number;
      };
    };

function durationSeconds(startedAt: string, nowMs: number): number {
  const start = Date.parse(startedAt);
  if (!Number.isFinite(start)) return 0;
  return Math.max(0, Math.round((nowMs - start) / 1000));
}

function isQuestionStep(
  step: string,
): step is "warmup" | "retry" | "fresh" {
  return step === "warmup" || step === "retry" || step === "fresh";
}

export function slySessionEvents(input: {
  prev: WeakestSessionView;
  next: WeakestSessionView;
  entryPoint: SlyEntryPoint;
  nowMs: number;
}): SlyCapture[] {
  const { prev, next } = input;
  if (!prev.ok || !next.ok) return [];
  if (prev.step === next.step && prev.sessionId === next.sessionId) {
    const prevFeedback =
      "feedback" in prev ? prev.feedback : null;
    const nextFeedback =
      "feedback" in next ? next.feedback : null;
    if (prevFeedback || !nextFeedback) {
      if (next.step !== "summary") return [];
    }
  }

  const events: SlyCapture[] = [];

  if (
    prev.step === "plan" &&
    next.step !== "plan" &&
    next.step !== "summary"
  ) {
    events.push({
      name: "sly_session_started",
      props: {
        type: "fix_weakest",
        course: next.course,
        lo_id: next.loNumber,
        entry_point: input.entryPoint,
        band_before: next.bandKey,
      },
    });
  }

  if (
    isQuestionStep(prev.step) &&
    isQuestionStep(next.step) &&
    prev.step === next.step &&
    prev.questionId === next.questionId &&
    !prev.feedback &&
    next.feedback
  ) {
    events.push({
      name: "sly_card_answered",
      props: {
        question_id: prev.questionId,
        correct: next.feedback.correct,
        attempt: prev.step === "retry" ? 2 : 1,
        hint_shown: prev.hint != null,
      },
    });
  }

  if (prev.step !== "summary" && next.step === "summary") {
    const duration_s = durationSeconds(next.startedAt, input.nowMs);
    if (next.status === "left_early") {
      events.push({
        name: "sly_session_abandoned",
        props: { step_reached: prev.step, duration_s },
      });
    } else {
      events.push({
        name: "sly_session_completed",
        props: {
          duration_s,
          check_correct: next.checkCorrect,
          check_total: next.checkTotal,
          score_before: next.scoreBefore,
          score_after: next.scoreAfter,
          credits_used: next.creditsUsed,
        },
      });
    }
  }

  return events;
}

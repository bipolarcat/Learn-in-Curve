"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { V4AnswerFeedback } from "@/components/v4/V4AnswerFeedback";
import {
  answerWeakestSession,
  continueWeakestSession,
  leaveWeakestSession,
} from "@/lib/sly/weakest-session-actions";
import {
  trackSlyCardAnswered,
  trackSlySessionAbandoned,
  trackSlySessionCompleted,
  trackSlySessionStarted,
} from "@/lib/analytics/events";
import {
  slySessionEvents,
  type SlyCapture,
  type SlyEntryPoint,
} from "@/lib/sly/session-analytics";
import {
  practiceTitle,
  sessionDeckLine,
  sessionScoreLine,
  type WeakestSessionView,
} from "@/lib/sly/weakest-session";
import {
  v4BtnPrimary,
  v4BtnSecondary,
  v4Card,
  v4Choice,
  v4ChoiceMark,
  v4H1,
  v4Muted,
  v4Page,
} from "@/lib/v4/ui";

function sendSessionEvents(events: SlyCapture[]) {
  for (const event of events) {
    if (event.name === "sly_session_started") {
      trackSlySessionStarted(event.props);
    } else if (event.name === "sly_card_answered") {
      trackSlyCardAnswered(event.props);
    } else if (event.name === "sly_session_completed") {
      trackSlySessionCompleted(event.props);
    } else {
      trackSlySessionAbandoned(event.props);
    }
  }
}

export function WeakestSession({
  initial,
  entryPoint = "dashboard",
}: {
  initial: WeakestSessionView;
  entryPoint?: SlyEntryPoint;
}) {
  const [view, setView] = useState(initial);
  const [choice, setChoice] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!initial.ok || initial.step === "summary" || initial.step === "plan") return;
    trackSlySessionStarted({
      type: "fix_weakest",
      course: initial.course,
      lo_id: initial.loNumber,
      entry_point: entryPoint,
      band_before: initial.bandKey,
    });
  }, [entryPoint, initial]);

  function run(task: () => Promise<WeakestSessionView>) {
    const prev = view;
    start(async () => {
      const next = await task();
      sendSessionEvents(
        slySessionEvents({
          prev,
          next,
          entryPoint,
          nowMs: Date.now(),
        }),
      );
      setView(next);
      // Keep the pick while its mark is on screen, so a wrong pick shows red.
      const marked = next.ok && "feedback" in next && next.feedback != null;
      if (!marked) setChoice("");
    });
  }

  if (!view.ok) {
    return (
      <div className={v4Page} data-sly-weakest="error">
        <h1 className={v4H1}>{practiceTitle("Practice")}</h1>
        <section className={`${v4Card} mt-5`}>
          <p className={v4Muted}>{view.error}</p>
          <Link href="/dashboard" className={`${v4BtnSecondary} mt-4`}>
            Back to Today
          </Link>
        </section>
      </div>
    );
  }

  if (view.step === "plan") {
    return (
      <div className={v4Page} data-sly-weakest="plan">
        <h1 className={v4H1}>{view.loLabel}</h1>
        <section className={`${v4Card} mt-4`}>
          <p className={v4Muted}>Opening the first question.</p>
        </section>
      </div>
    );
  }

  if (view.step === "summary") {
    const deck = sessionDeckLine(view.deckAdded);
    return (
      <div className={v4Page} data-sly-weakest="summary">
        <h1 className={v4H1}>{view.loLabel}</h1>
        <section className={`${v4Card} mt-4`}>
          <p className="text-sm font-semibold text-[color:var(--v4-ink)]" data-sly-scores="">
            {sessionScoreLine(view.rightCount, view.askedCount)}
          </p>
          {deck ? <p className={`${v4Muted} mt-2`}>{deck}</p> : null}
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/dashboard" className={v4BtnSecondary}>
              Done
            </Link>
            <Link href={view.loHref} className={v4BtnPrimary}>
              Open this topic
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const feedback = view.feedback;
  return (
    <div className={v4Page} data-sly-weakest={view.step}>
      <h1 className={v4H1}>{view.practiceTitle}</h1>
      <p className={`${v4Muted} mt-1`}>
        Question {view.index + 1} of {view.total}
      </p>
      <section className={`${v4Card} mt-4`}>
        <p className="text-sm leading-relaxed text-[color:var(--v4-ink)]">{view.prompt}</p>
        <div className="mt-4 grid gap-2">
          {view.options.map((option) => {
            const selected = choice === option.value;
            const isCorrect = feedback != null && view.correctValue === option.value;
            const state = feedback
              ? isCorrect
                ? "correct"
                : selected
                  ? "wrong"
                  : "muted"
              : selected
                ? "selected"
                : "idle";
            return (
              <button
                key={option.value}
                type="button"
                className={v4Choice(state)}
                disabled={pending || feedback != null}
                onClick={() => setChoice(option.value)}
              >
                {option.label}
                {v4ChoiceMark(state)}
              </button>
            );
          })}
        </div>
        {feedback ? (
          <div className="mt-4">
            <V4AnswerFeedback
              tone={feedback.correct ? "correct" : "wrong"}
              verdict={feedback.verdict}
            />
          </div>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2">
          {feedback ? (
            <button
              type="button"
              className={v4BtnPrimary}
              disabled={pending}
              onClick={() => run(() => continueWeakestSession(view.sessionId))}
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              className={v4BtnPrimary}
              disabled={pending || choice.length === 0}
              onClick={() =>
                run(() =>
                  answerWeakestSession({
                    sessionId: view.sessionId,
                    questionId: view.questionId,
                    choice,
                  }),
                )
              }
            >
              Check
            </button>
          )}
          <button
            type="button"
            className={v4BtnSecondary}
            disabled={pending}
            onClick={() => run(() => leaveWeakestSession(view.sessionId))}
          >
            Leave
          </button>
        </div>
      </section>
    </div>
  );
}

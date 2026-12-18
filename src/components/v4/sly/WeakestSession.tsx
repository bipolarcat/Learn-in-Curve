"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { V4AnswerFeedback } from "@/components/v4/V4AnswerFeedback";
import {
  answerWeakestSession,
  beginWeakestSession,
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
  formatSessionClock,
  WEAKEST_SESSION_LIMIT_MS,
  type WeakestSessionView,
} from "@/lib/sly/weakest-session";
import {
  v4BtnPrimary,
  v4BtnSecondary,
  v4Card,
  v4Choice,
  v4H1,
  v4Muted,
  v4Page,
} from "@/lib/v4/ui";

function stepTitle(view: Extract<WeakestSessionView, { ok: true; step: "warmup" | "retry" | "fresh" }>): string {
  const name =
    view.step === "warmup"
      ? "Warm-up"
      : view.step === "retry"
        ? "Retry"
        : "Fresh check";
  return `${name} ${view.index + 1} of ${view.total}`;
}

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
  const [leftMs, setLeftMs] = useState(WEAKEST_SESSION_LIMIT_MS);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!view.ok || view.step === "summary") return;
    const ends = Date.parse(view.endsAt);
    if (!Number.isFinite(ends)) return;
    const tick = () => setLeftMs(Math.max(0, ends - Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [view]);

  useEffect(() => {
    if (!view.ok || view.step === "summary" || leftMs > 0) return;
    start(async () => {
      const next = await leaveWeakestSession(view.sessionId);
      sendSessionEvents(
        slySessionEvents({
          prev: view,
          next,
          entryPoint,
          nowMs: Date.now(),
        }),
      );
      setView(next);
    });
  }, [entryPoint, leftMs, view]);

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
      setChoice("");
    });
  }

  if (!view.ok) {
    return (
      <div className={v4Page} data-sly-weakest="error">
        <h1 className={v4H1}>Fix my weakest LO</h1>
        <section className={`${v4Card} mt-5`}>
          <p className={v4Muted}>{view.error}</p>
          <Link href="/dashboard" className={`${v4BtnSecondary} mt-4`}>
            Back to Today
          </Link>
        </section>
      </div>
    );
  }

  const clock =
    view.step === "summary" ? null : (
      <p className={`${v4Muted} tabular-nums`} data-sly-clock="">
        {formatSessionClock(leftMs)} left
      </p>
    );

  if (view.step === "plan") {
    return (
      <div className={v4Page} data-sly-weakest="plan">
        <h1 className={v4H1}>Fix my weakest LO</h1>
        {clock}
        <section className={`${v4Card} mt-4`}>
          <p className="text-sm font-semibold text-[color:var(--v4-ink)]">
            {view.loLabel}
          </p>
          <p className={`${v4Muted} mt-1`}>
            {view.bandLabel}, score {view.scoreBefore}. About 10 minutes.
          </p>
          <ol className="mt-4 grid list-decimal gap-2 pl-5 text-sm text-[color:var(--v4-ink)]">
            {view.outline.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              className={v4BtnPrimary}
              disabled={pending}
              onClick={() => run(() => beginWeakestSession(view.sessionId))}
            >
              Start
            </button>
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

  if (view.step === "summary") {
    return (
      <div className={v4Page} data-sly-weakest="summary">
        <h1 className={v4H1}>Session summary</h1>
        <section className={`${v4Card} mt-4`}>
          <p className="text-sm font-semibold text-[color:var(--v4-ink)]">
            {view.loLabel}
          </p>
          <p className="mt-3 text-sm text-[color:var(--v4-ink)]" data-sly-scores="">
            Score {view.scoreBefore} before, {view.scoreAfter} after.
          </p>
          <p className={`${v4Muted} mt-1`}>
            {view.bandBefore} before, {view.bandAfter} after.
          </p>
          <p className="mt-3 text-sm text-[color:var(--v4-ink)]">{view.comeback}</p>
          {view.status === "left_early" ? (
            <p className={`${v4Muted} mt-2`}>You left early. This session still counts.</p>
          ) : view.timedOut ? (
            <p className={`${v4Muted} mt-2`}>The 10 minutes are up.</p>
          ) : (
            <p className={`${v4Muted} mt-2`}>Session complete.</p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={view.loHref} className={v4BtnPrimary}>
              Open this topic
            </Link>
            <Link href="/dashboard" className={v4BtnSecondary}>
              Back to Today
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const feedback = view.feedback;
  return (
    <div className={v4Page} data-sly-weakest={view.step}>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className={v4H1}>{stepTitle(view)}</h1>
        {clock}
      </div>
      <section className={`${v4Card} mt-4`}>
        <p className="text-sm leading-relaxed text-[color:var(--v4-ink)]">{view.prompt}</p>
        {view.hint ? (
          <p className={`${v4Muted} mt-3`}>Hint: {view.hint}</p>
        ) : null}
        <div className="mt-4 grid gap-2">
          {view.options.map((option) => {
            const selected = choice === option.value;
            const state = feedback
              ? feedback.correct && selected
                ? "correct"
                : !feedback.correct && selected
                  ? "wrong"
                  : "idle"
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
              </button>
            );
          })}
        </div>
        {feedback ? (
          <div className="mt-4">
            <V4AnswerFeedback
              tone={feedback.correct ? "correct" : "wrong"}
              verdict={feedback.verdict}
              explanation={
                [
                  feedback.detail,
                  feedback.misconception
                    ? `A common mix-up: ${feedback.misconception.myth} ${feedback.misconception.reality}`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ")
              }
            />
            {feedback.loHref ? (
              <Link href={feedback.loHref} className={`${v4BtnSecondary} mt-3`}>
                Open {feedback.loLabel ?? "this topic"}
              </Link>
            ) : null}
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

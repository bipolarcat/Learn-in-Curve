"use client";

import { useEffect, useRef, useState } from "react";
import { InlineDropdownResponseFields } from "@/components/pmq/QuestionResponseFields";
import { V4AnswerFeedback } from "@/components/v4/V4AnswerFeedback";
import type { DeckQuestion } from "@/lib/v4/deck-retry";
import { submitDeckRetry } from "@/lib/v4/mistakes-deck-actions";
import type { V4AnswerTone } from "@/lib/v4/answer-feedback";
import { pocketCorrectValue, pocketOptionEntries } from "@/lib/v4/pocket-practice";
import { v4BtnPrimary, v4Card, v4Choice, v4ChoiceMark } from "@/lib/v4/ui";

export type { DeckQuestion };

export function DeckRetryCard({
  question,
  onDone,
  takeFocus = false,
}: {
  question: DeckQuestion;
  onDone: (cleared: boolean) => void;
  /** After Next, move focus onto this question so it is not left on a removed button. */
  takeFocus?: boolean;
}) {
  const questionRef = useRef<HTMLDivElement>(null);
  const [choice, setChoice] = useState("");
  const [gapValues, setGapValues] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: V4AnswerTone;
    verdict: string;
    explanation: string;
    cleared: boolean;
    gaps: Record<string, boolean> | null;
    correctAnswer: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  useEffect(() => {
    if (!takeFocus) return;
    questionRef.current?.focus();
  }, [takeFocus]);

  const selectQuestion =
    question.questionType === "select_from_list" ? question : null;
  const choiceEntries =
    question.questionType === "multiple_choice"
      ? pocketOptionEntries(question.options)
      : [];
  const gapKeys = selectQuestion
    ? Object.keys(selectQuestion.options).sort()
    : [];
  const gapsReady =
    gapKeys.length > 0 && gapKeys.every((key) => Boolean(gapValues[key]));
  const canCheck = selectQuestion ? gapsReady : Boolean(choice);

  async function submit() {
    if (!canCheck || pending || feedback || lock.current) return;
    lock.current = true;
    setPending(true);
    const submittedAnswer = selectQuestion
      ? Object.fromEntries(gapKeys.map((key) => [key, gapValues[key] ?? ""]))
      : choice;
    const result = await submitDeckRetry({
      course: question.kind,
      questionId: question.id,
      submittedAnswer,
    });
    setPending(false);
    lock.current = false;
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setFeedback({
      tone: result.correct ? "correct" : "wrong",
      verdict: result.correct
        ? result.cleared
          ? "Cleared."
          : "Correct. Due again later."
        : "Missed. Back on day 1.",
      explanation: result.explanation,
      cleared: result.cleared,
      gaps: result.gaps,
      correctAnswer: result.correctAnswer,
    });
  }

  return (
    <div ref={questionRef} tabIndex={-1} className={`${v4Card} outline-none`}>
      {selectQuestion ? (
        <InlineDropdownResponseFields
          prompt={selectQuestion.prompt}
          options={selectQuestion.options}
          values={gapValues}
          disabled={pending || Boolean(feedback)}
          onChange={(key, value) =>
            setGapValues((prev) => ({ ...prev, [key]: value }))
          }
          getState={(key) => {
            if (!feedback) return gapValues[key] ? "selected" : "default";
            if (feedback.gaps && key in feedback.gaps) {
              return feedback.gaps[key] ? "correct" : "incorrect";
            }
            return feedback.tone === "correct" ? "correct" : "incorrect";
          }}
        />
      ) : (
        <>
          <p className="text-sm font-medium leading-relaxed">{question.prompt}</p>
          <ul className="mt-3 grid gap-2">
            {choiceEntries.map((option) => {
              const selected = choice === option.value;
              const correctValue =
                feedback && question.questionType === "multiple_choice"
                  ? pocketCorrectValue(feedback.correctAnswer, question.options)
                  : null;
              const state = feedback
                ? correctValue === option.value
                  ? "correct"
                  : selected
                    ? "wrong"
                    : "muted"
                : selected
                  ? "selected"
                  : "idle";
              return (
                <li key={option.value}>
                  <button
                    type="button"
                    disabled={pending || Boolean(feedback)}
                    aria-pressed={selected}
                    className={v4Choice(state)}
                    onClick={() => setChoice(option.value)}
                  >
                    {option.label}
                    {v4ChoiceMark(state)}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {feedback ? (
        <button
          type="button"
          className={`${v4BtnPrimary} mt-4`}
          onClick={() => onDone(feedback.cleared)}
        >
          Next
        </button>
      ) : (
        <button
          type="button"
          className={`${v4BtnPrimary} mt-4 disabled:bg-[color:var(--v4-sage-line)] disabled:text-[color:var(--v4-ink)] disabled:opacity-100`}
          disabled={!canCheck || pending}
          aria-busy={pending}
          onClick={() => void submit()}
        >
          {pending ? "Checking..." : "Check"}
        </button>
      )}
      {feedback ? (
        <V4AnswerFeedback
          className="mt-3"
          tone={feedback.tone}
          verdict={feedback.verdict}
          explanation={feedback.explanation}
        />
      ) : null}
      {error ? (
        <p className="mt-2 text-sm text-[color:var(--v4-ink)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

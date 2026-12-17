"use client";

import { useRef, useState } from "react";
import { V4AnswerFeedback } from "@/components/v4/V4AnswerFeedback";
import { submitDeckRetry } from "@/lib/v4/mistakes-deck-actions";
import type { V4AnswerTone } from "@/lib/v4/answer-feedback";
import { v4BtnPrimary, v4Card, v4Choice } from "@/lib/v4/ui";

export type DeckQuestion = {
  id: string;
  prompt: string;
  options: string[] | Record<string, string> | null;
  kind: "pmq" | "pfq";
};

export function DeckRetryCard({
  question,
  onDone,
}: {
  question: DeckQuestion;
  onDone: (cleared: boolean) => void;
}) {
  const [choice, setChoice] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: V4AnswerTone;
    verdict: string;
    explanation: string;
    cleared: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  const options = Array.isArray(question.options)
    ? question.options
    : question.options
      ? Object.entries(question.options).map(
          ([key, value]) => `${key.toUpperCase()}. ${value}`,
        )
      : [];

  async function submit() {
    if (!choice || pending || feedback || lock.current) return;
    lock.current = true;
    setPending(true);
    const submitted =
      question.kind === "pfq" && !Array.isArray(question.options)
        ? choice.toLowerCase()
        : choice;
    const result = await submitDeckRetry({
      course: question.kind,
      questionId: question.id,
      submittedAnswer: submitted,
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
    });
  }

  return (
    <div className={v4Card}>
      <p className="text-sm font-medium leading-relaxed">{question.prompt}</p>
      <ul className="mt-3 grid gap-2">
        {options.map((option, index) => {
          const letter = String.fromCharCode(97 + index);
          const value = Array.isArray(question.options) ? option : letter;
          const selected = choice === value || choice === option;
          const state =
            feedback && selected
              ? feedback.tone === "wrong"
                ? "wrong"
                : feedback.tone === "correct"
                  ? "correct"
                  : "selected"
              : selected
                ? "selected"
                : "idle";
          return (
            <li key={option}>
              <button
                type="button"
                disabled={pending || Boolean(feedback)}
                aria-pressed={selected}
                className={v4Choice(state)}
                onClick={() => setChoice(value)}
              >
                {option}
              </button>
            </li>
          );
        })}
      </ul>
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
          disabled={!choice || pending}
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

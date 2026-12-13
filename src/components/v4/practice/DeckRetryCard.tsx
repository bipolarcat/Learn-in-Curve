"use client";

import { useState } from "react";
import { submitDeckRetry } from "@/lib/v4/mistakes-deck-actions";
import { v4BtnPrimary, v4Card, v4Muted } from "@/lib/v4/ui";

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
  const [message, setMessage] = useState<string | null>(null);

  const options = Array.isArray(question.options)
    ? question.options
    : question.options
      ? Object.entries(question.options).map(
          ([key, value]) => `${key.toUpperCase()}. ${value}`,
        )
      : [];

  async function submit() {
    if (!choice || pending) return;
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
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setMessage(result.correct ? (result.cleared ? "Cleared." : "Correct. Due again later.") : "Missed. Back on day 1.");
    onDone(result.cleared);
  }

  return (
    <div className={v4Card}>
      <p className="text-sm font-medium leading-relaxed">{question.prompt}</p>
      <ul className="mt-3 grid gap-2">
        {options.map((option, index) => {
          const letter = String.fromCharCode(97 + index);
          const value = Array.isArray(question.options) ? option : letter;
          const selected = choice === value || choice === option;
          return (
            <li key={option}>
              <button
                type="button"
                className={`min-h-11 w-full rounded-[var(--v4-radius-button)] border px-3 text-left text-sm ${
                  selected
                    ? "border-[color:var(--v4-green)] bg-[color:var(--v4-sage)]"
                    : "border-[color:var(--v4-sage-line)]"
                }`}
                onClick={() => setChoice(value)}
              >
                {option}
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className={`${v4BtnPrimary} mt-4 disabled:bg-[color:var(--v4-sage-line)] disabled:text-[color:var(--v4-ink)] disabled:opacity-100`}
        disabled={!choice || pending}
        onClick={() => void submit()}
      >
        {pending ? "Checking…" : "Check"}
      </button>
      {message ? <p className={`${v4Muted} mt-2`}>{message}</p> : null}
    </div>
  );
}

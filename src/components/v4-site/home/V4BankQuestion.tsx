"use client";

import { useState } from "react";
import { TRIAL_QUESTIONS } from "@/lib/trial-questions";

const LETTERS = ["A", "B", "C", "D"] as const;

type QuestionId = (typeof TRIAL_QUESTIONS)[number]["id"];

type V4BankQuestionProps = {
  /** Live-bank copy already kept for the guest quiz. Not the design sample. */
  questionId: QuestionId;
  kicker: string;
  meta?: string;
  promptClassName?: string;
  onChecked?: (right: boolean) => void;
};

/**
 * One real bank question, answerable, with the bank's right and wrong line.
 * Local state only. No attempt row.
 */
export function V4BankQuestion({
  questionId,
  kicker,
  meta,
  promptClassName = "text-[16px]",
  onChecked,
}: V4BankQuestionProps) {
  const question = TRIAL_QUESTIONS.find((item) => item.id === questionId);
  const [picked, setPicked] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  if (!question) return null;

  const right = checked && picked === question.correct;

  return (
    <div>
      <div className="mb-3 flex justify-between gap-3 text-[13px] font-semibold text-[color:var(--v4-green)]">
        <span>{kicker}</span>
        {meta ? <span>{meta}</span> : null}
      </div>
      <p className={`m-0 mb-4 font-medium leading-[1.45] ${promptClassName}`}>
        {question.prompt}
      </p>
      <div
        role="radiogroup"
        aria-label="Answers"
        className="grid grid-cols-2 gap-2.5"
      >
        {question.options.map((option, index) => {
          const letter = LETTERS[index] ?? String(index + 1);
          const isCorrect = letter === question.correct;
          const isPicked = picked === letter;
          let border = "1.5px solid var(--v4-sage-line)";
          let background = "var(--v4-ground)";
          let weight = 400;
          let opacity = 1;
          let mark = "";
          if (isPicked && !checked) {
            border = "2px solid var(--v4-ink)";
            background = "var(--v4-sage)";
            weight = 600;
          }
          if (checked && isCorrect) {
            border = "2px solid #1F7A46";
            background = "#CDEBD6";
            weight = 600;
            mark = " ✓";
          } else if (checked && isPicked && !isCorrect) {
            border = "2px solid #B3261E";
            background = "#F6D0CB";
            weight = 600;
            mark = " ✗";
          } else if (checked) {
            opacity = 0.45;
          }
          return (
            <button
              key={letter}
              type="button"
              role="radio"
              aria-checked={isPicked}
              disabled={checked}
              className="v4-site-tap min-h-11 rounded-xl px-3.5 py-3 text-left text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)]"
              style={{ border, background, fontWeight: weight, opacity }}
              onClick={() => {
                if (checked) return;
                setPicked(letter);
              }}
            >
              {letter}) {option}
              {mark}
            </button>
          );
        })}
      </div>
      {checked ? null : (
        <button
          type="button"
          className="v4-site-tap mt-3.5 min-h-11 w-full rounded-xl bg-[color:var(--v4-ink)] px-3.5 py-3.5 text-[15px] font-semibold text-[color:var(--v4-ground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] disabled:opacity-70"
          disabled={picked === null}
          onClick={() => {
            if (picked === null) return;
            setChecked(true);
            onChecked?.(picked === question.correct);
          }}
        >
          {picked === null ? "Pick an answer" : "Check answer"}
        </button>
      )}
      {checked ? (
        <p
          role="status"
          className="m-0 mt-3 text-[14px] font-medium leading-[1.5]"
          style={{ color: right ? "var(--v4-green)" : "var(--v4-site-wrong)" }}
        >
          {right ? "Right. " : "Not quite. "}
          {question.explanation}
        </p>
      ) : null}
    </div>
  );
}

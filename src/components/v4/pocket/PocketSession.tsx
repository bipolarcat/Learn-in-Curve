"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { V4AnswerFeedback } from "@/components/v4/V4AnswerFeedback";
import { submitPocketAnswer } from "@/lib/v4/pocket-actions";
import {
  formatPocketClock,
  pocketCorrectValue,
  pocketOptionEntries,
  POCKET_SECONDS,
  type PocketQuestion,
} from "@/lib/v4/pocket-practice";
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
import type { SlyPlanCourse } from "@/lib/v4/sly-plan";

type SavedAnswer = { correct: boolean; saved: boolean };

export function PocketSession({
  course,
  questions,
}: {
  course: SlyPlanCourse;
  questions: PocketQuestion[];
}) {
  if (questions.length === 0) {
    return (
      <div className={v4Page} data-pocket-practice="empty">
        <h1 className={v4H1}>Pocket practice</h1>
        <section className={`${v4Card} mt-5`}>
          <p className={v4Muted}>
            No practice questions are available for this course yet.
          </p>
          <Link href="/dashboard" className={`${v4BtnSecondary} mt-4`}>
            Dashboard
          </Link>
        </section>
      </div>
    );
  }

  return <PocketRun course={course} questions={questions} />;
}

function PocketRun({
  course,
  questions,
}: {
  course: SlyPlanCourse;
  questions: PocketQuestion[];
}) {
  const router = useRouter();
  const deadlineRef = useRef(Date.now() + POCKET_SECONDS * 1000);
  const [left, setLeft] = useState(POCKET_SECONDS);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState("");
  const [pending, setPending] = useState(false);
  const [checked, setChecked] = useState(false);
  const [mark, setMark] = useState<boolean | null>(null);
  const [explanation, setExplanation] = useState("");
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const lock = useRef(false);
  const [answers, setAnswers] = useState<SavedAnswer[]>([]);
  const [phase, setPhase] = useState<"question" | "results">("question");
  const [endedBecause, setEndedBecause] = useState<"done" | "time" | null>(null);

  useEffect(() => {
    if (phase === "results") return;
    const tick = () => {
      const remain = Math.max(
        0,
        Math.ceil((deadlineRef.current - Date.now()) / 1000),
      );
      setLeft((current) => (current === remain ? current : remain));
      if (remain <= 0) {
        setEndedBecause((current) => current ?? "time");
        setPhase("results");
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [phase]);

  const question = questions[index] ?? null;
  const clock = formatPocketClock(left);
  const timedOut = endedBecause === "time" && answers.length < questions.length;

  async function check() {
    if (!question || !choice || pending || checked || lock.current) return;
    lock.current = true;
    setPending(true);
    const result = await submitPocketAnswer({
      course,
      questionId: question.id,
      submittedAnswer: choice,
    });
    setPending(false);
    lock.current = false;
    if (!result.ok) {
      setNote(result.error);
      setMark(null);
      setExplanation("");
      return;
    }
    setAnswers((current) => [
      ...current,
      { correct: result.correct, saved: result.saved },
    ]);
    setMark(result.correct);
    setExplanation(result.explanation);
    setCorrectAnswer(result.correctAnswer);
    setNote(
      result.correct
        ? result.cleared
          ? "Cleared."
          : "Correct."
        : "Missed. Back on day 1.",
    );
    setChecked(true);
  }

  function next() {
    if (index + 1 >= questions.length) {
      setEndedBecause("done");
      setPhase("results");
      return;
    }
    setIndex((current) => current + 1);
    setChoice("");
    setChecked(false);
    setMark(null);
    setExplanation("");
    setCorrectAnswer("");
    setNote(null);
  }

  if (phase === "results" || !question) {
    return (
      <PocketResults
        questions={questions.length}
        answers={answers}
        timedOut={timedOut}
        onAgain={() => router.push(`/dashboard/pocket?set=${Date.now()}`)}
      />
    );
  }

  const options = pocketOptionEntries(question.options);

  return (
    <div className={v4Page} data-pocket-practice="session">
      <div className="sticky top-0 z-10 -mx-4 flex items-start justify-between gap-3 bg-[color:var(--v4-ground)] px-4 py-2 sm:-mx-6 sm:px-6">
        <div className="min-w-0">
          <h1 className={v4H1}>Pocket practice</h1>
          <p className={`${v4Muted} mt-1`}>
            Question {index + 1} of {questions.length}
          </p>
        </div>
        <p
          className="shrink-0 pt-1 font-[family-name:var(--v4-font-display)] text-2xl font-extrabold tabular-nums text-[color:var(--v4-ink)]"
          role="timer"
          aria-label={`Time left ${clock}`}
        >
          {clock}
        </p>
      </div>

      <section className={`${v4Card} mt-4`}>
        <p className="min-w-0 whitespace-pre-wrap break-words text-sm font-medium leading-relaxed">
          {question.prompt}
        </p>
        {question.items && question.items.length > 0 ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {question.items.map((item, itemIndex) => (
              <li key={`${itemIndex}-${item}`} className="min-w-0 break-words">
                {item}
              </li>
            ))}
          </ul>
        ) : null}
        <ul className="mt-3 grid gap-2">
          {options.map((option) => {
            const selected = choice === option.value;
            const correctValue = checked
              ? pocketCorrectValue(correctAnswer, question.options)
              : null;
            const state = checked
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
                  disabled={pending || checked}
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
        {checked ? (
          <button type="button" className={`${v4BtnPrimary} mt-4 w-full sm:w-auto`} onClick={next}>
            {index + 1 >= questions.length ? "See results" : "Next"}
          </button>
        ) : (
          <button
            type="button"
            className={`${v4BtnPrimary} mt-4 w-full disabled:bg-[color:var(--v4-sage-line)] disabled:text-[color:var(--v4-ink)] disabled:opacity-100 sm:w-auto`}
            disabled={!choice || pending}
            aria-busy={pending}
            onClick={() => void check()}
          >
            {pending ? "Checking..." : "Check"}
          </button>
        )}
        {checked && note && mark != null ? (
          <V4AnswerFeedback
            className="mt-3"
            tone={mark ? "correct" : "wrong"}
            verdict={note}
            explanation={explanation}
          />
        ) : note ? (
          <p className={`${v4Muted} mt-2`} role="alert">
            {note}
          </p>
        ) : null}
      </section>
    </div>
  );
}

function PocketResults({
  questions,
  answers,
  timedOut,
  onAgain,
}: {
  questions: number;
  answers: SavedAnswer[];
  timedOut: boolean;
  onAgain: () => void;
}) {
  const correct = answers.filter((answer) => answer.correct).length;
  const missed = answers.some((answer) => !answer.correct && answer.saved);
  const heading =
    answers.length === 0
      ? "Time is up"
      : timedOut
        ? `${correct} of ${answers.length} correct`
        : `${correct} of ${questions} correct`;

  return (
    <div className={v4Page} data-pocket-practice="results">
      <h1 className={v4H1}>Pocket practice</h1>
      <section className={`${v4Card} mt-5`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-xl font-extrabold text-[color:var(--v4-ink)]">
          {heading}
        </h2>
        {timedOut && answers.length > 0 ? (
          <p className={`${v4Muted} mt-2`}>Time is up.</p>
        ) : null}
        {answers.length === 0 ? (
          <p className={`${v4Muted} mt-2`}>No answers saved.</p>
        ) : null}
        {missed ? (
          <p className={`${v4Muted} mt-2`}>Misses are on your Mistakes deck.</p>
        ) : null}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <button type="button" className={`${v4BtnPrimary} w-full sm:w-auto`} onClick={onAgain}>
            Another set
          </button>
          <Link href="/dashboard" className={`${v4BtnSecondary} w-full sm:w-auto`}>
            Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}

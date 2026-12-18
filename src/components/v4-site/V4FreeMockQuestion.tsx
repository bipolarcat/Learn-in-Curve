"use client";

import type { ReactNode } from "react";
import { V4InkStar } from "@/components/v4-site/shapes";
import { Spinner } from "@/components/ui/spinner";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-white";

export type V4MockOption = {
  letter: string;
  label: string;
  selected: boolean;
};

type V4FreeMockQuestionProps = {
  index: number;
  total: number;
  reachableThrough: number;
  onJump: (index: number) => void;
  prompt: string;
  options: V4MockOption[] | null;
  onSelect: (letter: string) => void;
  selectDisabled: boolean;
  customBody?: ReactNode;
  hint: string;
  canContinue: boolean;
  continueLabel: string;
  onContinue: () => void;
  onPrevious: () => void;
  showPrevious: boolean;
  previousPending: boolean;
  continuePending: boolean;
  navPending: boolean;
};

export function V4FreeMockQuestion({
  index,
  total,
  reachableThrough,
  onJump,
  prompt,
  options,
  onSelect,
  selectDisabled,
  customBody,
  hint,
  canContinue,
  continueLabel,
  onContinue,
  onPrevious,
  showPrevious,
  previousPending,
  continuePending,
  navPending,
}: V4FreeMockQuestionProps) {
  return (
    <section
      className="relative rounded-[28px] border-[1.5px] border-[color:var(--v4-ink)] bg-white p-[clamp(24px,4vw,44px)] text-[color:var(--v4-ink)] shadow-[var(--v4-site-card-shadow)]"
      aria-labelledby="free-mock-quiz-title"
      data-quiz-card=""
      data-v4-free-mock=""
    >
      <V4InkStar
        filled
        motion={false}
        className="pointer-events-none absolute max-[479px]:hidden min-[480px]:-right-[22px] min-[480px]:-top-[26px] min-[480px]:w-[52px]"
      />
      <div className="mb-[18px] flex flex-wrap items-center justify-between gap-3">
        <span className="text-[14px] font-semibold text-[color:var(--v4-green)]">
          Question {index + 1} of {total}
        </span>
        <span className="rounded-lg bg-[color:var(--v4-sage)] px-2.5 py-1.5 font-v4-mono text-[13px]">
          Not timed
        </span>
      </div>
      <div className="mb-7 flex gap-1">
        {Array.from({ length: total }, (_, step) => {
          const current = step === index;
          const past = step < index;
          const bg = past
            ? "bg-[color:var(--v4-green)]"
            : current
              ? "bg-[color:var(--v4-orange)]"
              : "bg-[color:var(--v4-sage)]";
          const bar = (
            <span className={`block h-1.5 w-full rounded-full ${bg}`} />
          );
          const reachable = step <= reachableThrough && !navPending;
          if (!reachable && !current) {
            return (
              <span key={step} className="flex h-11 flex-1 items-center">
                {bar}
              </span>
            );
          }
          return (
            <button
              key={step}
              type="button"
              aria-current={current ? "step" : undefined}
              aria-label={`Question ${step + 1}`}
              disabled={!reachable}
              onClick={() => onJump(step)}
              className={`flex h-11 flex-1 items-center ${focusRing} disabled:cursor-default`}
            >
              {bar}
            </button>
          );
        })}
      </div>

      {customBody ? (
        customBody
      ) : (
        <>
          <p
            id="free-mock-quiz-title"
            className="m-0 mb-[22px] font-v4-display text-[clamp(20px,2vw,26px)] font-extrabold leading-[1.35] tracking-[-0.01em]"
          >
            {prompt}
          </p>
          <div
            className="flex flex-col gap-2.5"
            role="radiogroup"
            aria-label={`Question ${index + 1} options`}
          >
            {(options ?? []).map((option) => (
              <button
                key={option.letter}
                type="button"
                role="radio"
                aria-checked={option.selected}
                disabled={selectDisabled}
                onClick={() => onSelect(option.letter)}
                className={`flex items-center gap-3.5 rounded-[14px] px-[18px] py-4 text-left text-[16px] text-[color:var(--v4-ink)] disabled:cursor-default ${focusRing} ${
                  option.selected
                    ? "border-2 border-[color:var(--v4-ink)] bg-[color:var(--v4-sage)]"
                    : "border-[1.5px] border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)]"
                }`}
              >
                <span
                  className={`flex size-[30px] shrink-0 items-center justify-center rounded-lg text-[14px] font-bold ${
                    option.selected
                      ? "bg-[color:var(--v4-ink)] text-white"
                      : "border border-[color:var(--v4-sage-line)] bg-white text-[color:var(--v4-ink)]"
                  }`}
                >
                  {option.letter}
                </span>
                {option.label}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          {showPrevious ? (
            <button
              type="button"
              className={`v4-site-tap inline-flex min-h-11 w-fit items-center justify-center rounded-[14px] border-2 border-[color:var(--v4-ink)] bg-white px-5 text-[16px] font-semibold text-[color:var(--v4-ink)] disabled:opacity-60 ${focusRing}`}
              disabled={navPending}
              aria-busy={previousPending}
              aria-label={previousPending ? "Going back" : "Previous"}
              onClick={onPrevious}
            >
              {previousPending ? (
                <Spinner variant="bars" size={14} className="text-current" aria-hidden />
              ) : (
                "Previous"
              )}
            </button>
          ) : null}
          <span className="text-[14px] text-[color:var(--v4-ink-secondary)]" role="status">
            {hint}
          </span>
        </div>
        <button
          type="button"
          className={`v4-site-tap inline-flex min-h-11 items-center justify-center rounded-[14px] px-7 py-4 text-[16px] font-semibold text-white disabled:cursor-not-allowed ${focusRing} ${
            canContinue && !navPending
              ? "bg-[color:var(--v4-action)]"
              : "bg-[color:var(--v4-site-disabled)]"
          }`}
          disabled={!canContinue || navPending}
          aria-busy={continuePending || undefined}
          aria-label={
            !canContinue
              ? "Choose an answer to continue"
              : continuePending
                ? continueLabel === "Finish"
                  ? "Finishing"
                  : "Continuing"
                : continueLabel
          }
          onClick={onContinue}
        >
          {continuePending ? (
            <Spinner variant="bars" size={14} className="text-current" aria-hidden />
          ) : (
            continueLabel
          )}
        </button>
      </div>
    </section>
  );
}

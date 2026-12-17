import type { V4AnswerTone } from "@/lib/v4/answer-feedback";

const toneClass: Record<V4AnswerTone, string> = {
  correct: "text-[color:var(--v4-green)]",
  wrong: "text-[color:var(--v4-orange)]",
  neutral: "text-[color:var(--v4-ink)]",
};

/**
 * Verdict paints immediately. The explanation then slides in.
 * Same timing on quiz, recall, retries and Pocket practice (LIC-254).
 */
export function V4AnswerFeedback({
  tone,
  verdict,
  explanation,
  className = "",
}: {
  tone: V4AnswerTone;
  verdict: string;
  explanation?: string | null;
  className?: string;
}) {
  const body = explanation?.trim() ?? "";
  return (
    <div role="status" aria-live="polite" className={className}>
      <p className={`text-sm font-semibold ${toneClass[tone]}`}>{verdict}</p>
      {body ? (
        <p className="v4-explain-in mt-1 text-sm leading-relaxed text-[color:var(--v4-ink)]">
          {body}
        </p>
      ) : null}
    </div>
  );
}

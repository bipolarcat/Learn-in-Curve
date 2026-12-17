import Link from "next/link";
import { StartWithSlyLink } from "@/components/v4/sly/StartWithSlyLink";
import type { MarksLostRow, WhyRightRow } from "@/lib/v4/mock-results";
import { v4Card, v4Muted } from "@/lib/v4/ui";

export function V4MockResultsExtras({
  marksLost,
  totalLost,
  why,
  estimatedMarks,
}: {
  marksLost: MarksLostRow[];
  totalLost: number;
  why: WhyRightRow[];
  estimatedMarks: Array<{ label: string; score: number; marks: number }>;
}) {
  return (
    <div className="mx-auto mt-4 grid w-full max-w-2xl gap-3 px-3">
      <section className={v4Card}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Marks lost by LO
        </h2>
        <p className={`${v4Muted} mt-1`}>
          {totalLost} mark{totalLost === 1 ? "" : "s"} lost in total.
        </p>
        <ul className="mt-3">
          {marksLost.length === 0 ? (
            <li className={v4Muted}>No marks lost against a known LO.</li>
          ) : (
            marksLost.map((row) => (
              <li key={row.loNumber} className="border-b border-[color:var(--v4-sage-line)] py-2 last:border-b-0">
                <Link
                  href={row.href}
                  className="flex min-h-11 items-center justify-between text-sm font-semibold"
                >
                  <span>{row.label}</span>
                  <span className={v4Muted}>{row.lost} lost</span>
                </Link>
              </li>
            ))
          )}
        </ul>
      </section>
      {why.length > 0 ? (
        <section className={v4Card}>
          <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
            Why it&apos;s right
          </h2>
          <ul className="mt-3 grid gap-3">
            {why.map((row) => (
              <li key={row.questionId} className="text-sm leading-relaxed">
                {row.explanation}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {estimatedMarks.length > 0 ? (
        <section className={v4Card}>
          <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
            Written answers
          </h2>
          <ul className="mt-3">
            {estimatedMarks.map((row) => (
              <li
                key={row.label}
                className="flex min-h-11 items-center justify-between text-sm"
              >
                <span>{row.label}</span>
                <span>
                  Estimated mark {row.score}/{row.marks}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <StartWithSlyLink />
    </div>
  );
}

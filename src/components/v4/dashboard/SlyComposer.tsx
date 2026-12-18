"use client";

import Link from "next/link";
import { useV4Flags } from "@/components/v4/V4FlagContext";
import { slyComposerChips } from "@/lib/v4/composer-chips";
import { weakestSessionHref } from "@/lib/sly/session-analytics";
import {
  examWeekPlanNote,
  type SlyPlanCourse,
  type SlyPlanItem,
} from "@/lib/v4/sly-plan";
import { v4BtnPrimary, v4CardQuiet, v4Focus, v4Muted, v4Press } from "@/lib/v4/ui";

/**
 * AI Pro home. Start with Sly opens the weakest-LO session when v4_sly
 * is on. A due miss is the first line of the plan and opens that retry.
 * Otherwise the field opens today's Sly. Chips are the rest of the plan.
 */
export function SlyComposer({
  items,
  course,
  daysUntilExam,
  examWeek = false,
  restDay = false,
  pacingNote = "",
  pacingMode = "middle",
}: {
  items: SlyPlanItem[];
  course: SlyPlanCourse;
  daysUntilExam: number | null;
  examWeek?: boolean;
  restDay?: boolean;
  pacingNote?: string;
  pacingMode?: "far" | "middle" | "exam_week";
}) {
  const offer = items.find(
    (item) => item.rule === "retries_due" && !item.blurred,
  );
  const chips = slyComposerChips(
    offer ? items.filter((item) => item !== offer) : items,
    { course, daysUntilExam },
  );
  const { v4Sly } = useV4Flags();

  return (
    <section
      className={`${v4CardQuiet} min-h-[16rem]`}
      aria-label="Sly"
      data-pacing={pacingMode}
    >
      {v4Sly ? (
        <Link
          href={weakestSessionHref("dashboard")}
          className={`${v4BtnPrimary} mb-3 w-full`}
          data-sly-start=""
        >
          Start with Sly
        </Link>
      ) : null}
      {restDay ? (
        <p className={v4Muted}>
          Rest day. Your plan is here on the next study day.
        </p>
      ) : (
        <>
          <Link
            href={offer ? offer.href : "/dashboard/sly"}
            className={`flex min-h-28 w-full items-start rounded-[var(--v4-radius-button)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] px-4 py-4 text-lg text-[color:var(--v4-ink-secondary)] ${v4Press} ${v4Focus}${offer ? " v4-retry-offer" : ""}`}
          >
            {offer ? offer.title : "What shall we work on today?"}
          </Link>
          {examWeek ? (
            <p className={`${v4Muted} mt-3 v4-pacing-note`}>
              {examWeekPlanNote(course)}
            </p>
          ) : pacingNote ? (
            <p className={`${v4Muted} mt-3 v4-pacing-note`}>{pacingNote}</p>
          ) : null}
          {chips.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <li key={`${chip.label}-${chip.href}`}>
                  <Link
                    href={chip.href}
                    className={`inline-flex min-h-11 items-center rounded-full border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] px-3 text-sm font-semibold text-[color:var(--v4-ink)] ${v4Press} ${v4Focus} hover:border-[color:var(--v4-green)] hover:text-[color:var(--v4-green)]`}
                  >
                    {chip.label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3 min-h-11" aria-hidden />
          )}
        </>
      )}
    </section>
  );
}

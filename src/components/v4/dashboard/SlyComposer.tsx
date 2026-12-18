"use client";

import Link from "next/link";
import { useV4Flags } from "@/components/v4/V4FlagContext";
import { weakestSessionHref } from "@/lib/sly/session-analytics";
import type { SlyPlanCourse, SlyPlanItem } from "@/lib/v4/sly-plan";
import { v4BtnPrimary, v4CardQuiet, v4Focus, v4Muted, v4Press } from "@/lib/v4/ui";

/**
 * Compact practice card for the AI Pro home.
 * The session picks the topic, so the card does not name one.
 * v4_sly on: Start practice opens the session. A due miss is one small link.
 */
export function SlyComposer({
  items,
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
  const { v4Sly } = useV4Flags();

  return (
    <section className={v4CardQuiet} aria-label="Sly" data-sly-practice="">
      <p className="text-sm font-semibold text-[color:var(--v4-ink)]">Quick practice</p>
      <p className={`${v4Muted} mt-1`}>A short set of questions on your weakest topic.</p>
      {v4Sly ? (
        <Link
          href={weakestSessionHref("dashboard")}
          className={`${v4BtnPrimary} mt-3 w-full`}
          data-sly-start=""
        >
          Start practice
        </Link>
      ) : (
        <Link
          href="/dashboard/sly"
          className={`${v4BtnPrimary} mt-3 w-full`}
        >
          Open Sly
        </Link>
      )}
      {offer ? (
        <Link
          href={offer.href}
          className={`mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--v4-green)] ${v4Press} ${v4Focus}`}
        >
          Retry a due mistake
        </Link>
      ) : null}
    </section>
  );
}

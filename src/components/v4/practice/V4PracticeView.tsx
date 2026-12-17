"use client";

import { useState } from "react";
import Link from "next/link";
import { DeckRetryCard, type DeckQuestion } from "@/components/v4/practice/DeckRetryCard";
import type { PracticeMockRow } from "@/lib/v4/practice-model";
import {
  v4BtnSecondary,
  v4Card,
  v4H1,
  v4Muted,
  v4Page,
  v4Row,
} from "@/lib/v4/ui";

export type { PracticeMockRow };

export function V4PracticeView({
  dueCount,
  starterLockHref,
  starterCapped,
  questions,
  mocks,
}: {
  dueCount: number;
  starterLockHref: string | null;
  starterCapped: boolean;
  questions: DeckQuestion[];
  mocks: PracticeMockRow[];
}) {
  const [queue, setQueue] = useState(questions);
  const current = queue[0] ?? null;

  return (
    <div className={v4Page}>
      <h1 className={v4H1}>Practice</h1>
      <p className={`${v4Muted} mt-2`}>
        Your Mistakes deck and full mocks. Practice for each LO is inside the Course.
      </p>

      <section className={`${v4Card} mt-5`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Mistakes deck
        </h2>
        <p className={`${v4Muted} mt-1`}>
          {dueCount === 0
            ? "Nothing due. Missed quiz and mock questions land here."
            : `${dueCount} due now.`}
        </p>
        {starterCapped && starterLockHref ? (
          <p className={`${v4Muted} mt-2`}>
            Starter includes misses from your last quiz.{" "}
            <Link href={starterLockHref} className="font-semibold underline">
              See plans
            </Link>{" "}
            for the full deck.
          </p>
        ) : null}
        {current ? (
          <div className="mt-4">
            <DeckRetryCard
              question={current}
              onDone={() => {
                setQueue((q) => q.slice(1));
              }}
            />
          </div>
        ) : null}
      </section>

      <section className={`${v4Card} mt-4`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Mocks
        </h2>
        <ul className="mt-3">
          {mocks.map((row) => (
            <li key={row.label}>
              {row.locked ? (
                <Link href={row.lockHref} className={v4Row}>
                  <span>{row.label}</span>
                  <span className={v4Muted}>Locked</span>
                </Link>
              ) : (
                <Link href={row.href} className={v4Row}>
                  <span>{row.label}</span>
                  <span className={v4Muted}>Open</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      {queue.length > 1 ? (
        <p className={`${v4Muted} mt-3`}>{queue.length - 1} more in this session</p>
      ) : null}

      <Link href="/dashboard" className={`${v4BtnSecondary} mt-6`}>
        Dashboard
      </Link>
    </div>
  );
}

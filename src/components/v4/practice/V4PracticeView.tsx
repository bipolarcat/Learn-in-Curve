"use client";

import { useState } from "react";
import Link from "next/link";
import { DeckRetryCard, type DeckQuestion } from "@/components/v4/practice/DeckRetryCard";
import {
  v4BtnSecondary,
  v4Card,
  v4H1,
  v4Muted,
  v4Page,
  v4Row,
} from "@/lib/v4/ui";

export type PracticeLoRow = {
  loNumber: number;
  title: string;
  href: string;
  needsWork: boolean;
};

export type PracticeMockRow = {
  label: string;
  href: string;
  locked: boolean;
  lockHref: string;
};

export function V4PracticeView({
  dueCount,
  starterLockHref,
  starterCapped,
  questions,
  quizLos,
  recallLos,
  mocks,
}: {
  dueCount: number;
  starterLockHref: string | null;
  starterCapped: boolean;
  questions: DeckQuestion[];
  quizLos: PracticeLoRow[];
  recallLos: PracticeLoRow[];
  mocks: PracticeMockRow[];
}) {
  const [queue, setQueue] = useState(questions);
  const current = queue[0] ?? null;

  return (
    <div className={v4Page}>
      <h1 className={v4H1}>Practice</h1>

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
          Quiz by LO
        </h2>
        <ul className="mt-3">
          {quizLos.map((row) => (
            <li key={row.loNumber}>
              <Link href={row.href} className={`${v4Row} min-w-0`}>
                <span className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
                  <span className="min-w-0 truncate">{row.title}</span>
                  {row.needsWork ? (
                    <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-[color:var(--v4-action)]">
                      Needs work
                    </span>
                  ) : null}
                </span>
                <span className={`${v4Muted} shrink-0`}>Drill</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${v4Card} mt-4`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Recall
        </h2>
        <ul className="mt-3">
          {recallLos.map((row) => (
            <li key={row.loNumber}>
              <Link href={row.href} className={v4Row}>
                <span>{row.title}</span>
                <span className={v4Muted}>Learn</span>
              </Link>
            </li>
          ))}
        </ul>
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

"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { V4ForestSquare, V4PeachCircle } from "@/components/v4-site/shapes";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";
import { v4SiteLinks } from "@/components/v4-site/links";
import type { FreeMockExamConfig } from "@/lib/free-mock/config";
import type { FreeMockExamId } from "@/lib/free-mock/types";
import { freeMockHeadline, freeMockSupportLine } from "@/lib/v4/site-copy";

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-ground)]";

const CHIPS: { id: FreeMockExamId; href: string; label: string }[] = [
  { id: "apm-pmq", href: v4SiteLinks.pmqMock, label: "PMQ" },
  { id: "apm-pfq", href: v4SiteLinks.pfqMock, label: "PFQ" },
  { id: "pmp", href: v4SiteLinks.pmpMock, label: "PMP" },
];

const LiveContext = createContext<{
  live: boolean;
  setLive: (live: boolean) => void;
  index: number;
  total: number;
  setProgress: (index: number, total: number) => void;
} | null>(null);

export function useV4FreeMockLive(
  live: boolean,
  index: number,
  total: number,
) {
  const ctx = useContext(LiveContext);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  useEffect(() => {
    const current = ctxRef.current;
    if (!current) return;
    current.setLive(live);
    current.setProgress(index, total);
    return () => current.setLive(false);
  }, [live, index, total]);
}

export function V4FreeMockChrome({
  config,
  children,
}: {
  config: FreeMockExamConfig;
  children: ReactNode;
}) {
  const [live, setLive] = useState(true);
  const [index, setIndex] = useState(0);
  const [total, setTotal] = useState(0);
  const value = {
    live,
    setLive,
    index,
    total,
    setProgress: (nextIndex: number, nextTotal: number) => {
      setIndex(nextIndex);
      setTotal(nextTotal);
    },
  };
  const headline = freeMockHeadline(config);
  const support = freeMockSupportLine(config);
  const chips =
    config.examId === "pmp" ? CHIPS : CHIPS.filter((chip) => chip.id !== "pmp");
  const pct = total > 0 ? Math.round(((index + 1) / total) * 100) : 0;

  return (
    <LiveContext.Provider value={value}>
      <V4SiteFrame>
        {live ? (
          <div className="sticky top-0 z-20 border-b border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)]">
            <div className={`mx-auto flex max-w-[860px] items-center gap-3 py-2 ${pad}`}>
              <p className="m-0 shrink-0 text-[14px] font-semibold">
                Question {index + 1}
                {total > 0 ? ` of ${total}` : ""}
              </p>
              <div
                className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[color:var(--v4-sage)]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-label="Mock progress"
              >
                <span
                  className="block h-full bg-[color:var(--v4-orange)]"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <section
            className={`mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-8 pb-8 pt-10 ${pad}`}
          >
            <div className="flex min-w-[min(100%,520px)] flex-1 flex-col gap-4">
              <span className="w-fit rounded-full border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] px-3.5 py-2 text-[14px] font-semibold text-[color:var(--v4-green)]">
                Free · No account needed
              </span>
              <h1 className="m-0 font-v4-display text-[clamp(40px,4.6vw,62px)] font-extrabold leading-none tracking-[-0.04em]">
                {headline.lead}{" "}
                <span className="text-[color:var(--v4-orange)]">{headline.accent}</span>
              </h1>
              <p className="m-0 max-w-[560px] text-[18px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
                {support}
              </p>
            </div>
            <div className="flex gap-2">
              {chips.map((chip) => {
                const on = chip.id === config.examId;
                return (
                  <Link
                    key={chip.id}
                    href={chip.href}
                    aria-current={on ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] px-[18px] py-2.5 text-[14px] font-semibold no-underline ${focusRing} ${
                      on
                        ? "border-[color:var(--v4-ink)] bg-[color:var(--v4-ink)] text-white"
                        : "border-[color:var(--v4-sage-line)] bg-white text-[color:var(--v4-ink)]"
                    }`}
                  >
                    {chip.label}
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <section className={`relative mx-auto max-w-[1280px] pb-20 ${live ? "pt-4" : ""} ${pad}`}>
          {live ? null : (
            <>
              <V4PeachCircle className="pointer-events-none absolute left-3 top-[60px] size-[200px] sm:left-[clamp(0px,2vw,40px)] sm:size-[260px]" />
              <V4ForestSquare
                radiusClass="rounded-[44px]"
                className="pointer-events-none absolute bottom-10 right-6 size-[160px] sm:right-[clamp(16px,2vw,40px)] sm:size-[220px]"
              />
            </>
          )}
          <div className="relative z-10 mx-auto min-w-0 max-w-[860px] max-[479px]:overflow-x-clip">
            {children}
          </div>
        </section>

        {live ? null : (
          <section className={`mx-auto max-w-[760px] pb-24 ${pad}`}>
            <h2 className="m-0 font-v4-display text-[28px] font-extrabold">
              Frequently asked questions
            </h2>
            <div className="mt-4 border-t border-[color:var(--v4-sage-line)]">
              {config.faqs.map((item, faqIndex) => (
                <details
                  key={item.q}
                  open={faqIndex === 0}
                  className="border-b border-[color:var(--v4-sage-line)] py-3"
                >
                  <summary className="min-h-11 cursor-pointer py-2 text-[16px] font-semibold">
                    {item.q}
                  </summary>
                  <p className="m-0 pb-2 text-[16px] leading-[1.65] text-[color:var(--v4-ink-secondary)]">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </section>
        )}
      </V4SiteFrame>
    </LiveContext.Provider>
  );
}

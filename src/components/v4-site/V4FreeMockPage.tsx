import type { ReactNode } from "react";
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

export function V4FreeMockPage({
  config,
  children,
}: {
  config: FreeMockExamConfig;
  children: ReactNode;
}) {
  const headline = freeMockHeadline(config);
  const support = freeMockSupportLine(config);
  const chips =
    config.examId === "pmp" ? CHIPS : CHIPS.filter((chip) => chip.id !== "pmp");

  return (
    <V4SiteFrame>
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

      <section className={`relative mx-auto max-w-[1280px] pb-20 ${pad}`}>
        <V4PeachCircle className="pointer-events-none absolute left-3 top-[60px] size-[200px] sm:left-[clamp(0px,2vw,40px)] sm:size-[260px]" />
        <V4ForestSquare
          radiusClass="rounded-[44px]"
          className="pointer-events-none absolute bottom-10 right-6 size-[160px] sm:right-[clamp(16px,2vw,40px)] sm:size-[220px]"
        />
        <div className="relative z-10 mx-auto min-w-0 max-w-[860px] max-[479px]:overflow-x-clip">{children}</div>
      </section>

      <section className={`mx-auto flex max-w-[1280px] flex-wrap gap-5 pb-24 ${pad}`}>
        {config.faqs.map((item) => (
          <article
            key={item.q}
            className="min-w-[min(100%,300px)] flex-1 basis-[300px] rounded-[24px] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] p-7"
          >
            <h2 className="m-0 mb-2 font-v4-display text-[20px] font-extrabold">
              {item.q}
            </h2>
            <p className="m-0 text-[15px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
              {item.a}
            </p>
          </article>
        ))}
      </section>
    </V4SiteFrame>
  );
}

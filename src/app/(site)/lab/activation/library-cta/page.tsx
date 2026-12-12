import type { Metadata } from "next";
import Link from "next/link";
import { buildTitle } from "@/lib/seo/title";

export const metadata: Metadata = {
  title: buildTitle("Preview: library CTAs"),
  robots: { index: false, follow: false },
};

const RELATED = [
  { href: "/library/apm-pmq-risk-management", label: "Risk management" },
  { href: "/library/apm-pmq-issue-management", label: "Issue management" },
  { href: "/library/apm-pmq-change-control", label: "Change control" },
  { href: "/library/apm-pmq-assurance", label: "Assurance" },
] as const;

/**
 * Design preview for activation item 4 — topic CTA + related + sticky mobile.
 */
export default function LibraryCtaPreviewPage() {
  return (
    <main className="relative min-h-[100dvh] bg-paper pb-24">
      <div className="wrap py-6">
        <p className="text-[12px] font-medium tracking-tight text-olive">
          Preview · item 4 · topic: risk management
        </p>
        <h1 className="mt-1.5 font-display text-[1.25rem] font-bold tracking-[-0.03em] text-ink">
          Library topic CTA
        </h1>
        <p className="mt-1.5 max-w-[42ch] text-[13px] text-ink/60">
          <Link
            href="/lab/activation"
            className="underline decoration-ink/25 underline-offset-2"
          >
            All previews
          </Link>
        </p>
      </div>

      <article className="wrap mx-auto max-w-[40rem]">
        <h2 className="font-display text-[1.5rem] font-bold tracking-[-0.03em] text-ink">
          Risk management
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-ink/70">
          First section of the article would sit here. After it, the mid-page
          topic CTA:
        </p>

        <aside className="mt-6 rounded-xl border border-teal/30 bg-[color-mix(in_srgb,var(--teal)_10%,rgb(var(--paper-rgb)))] px-4 py-4">
          <p className="font-body text-[14px] font-semibold text-ink">
            Test yourself on risk management: free PMQ mock
          </p>
          <Link
            href="/free-mock-exam/apm-pmq"
            className="btn btn-primary mt-3 inline-flex min-h-11 w-full items-center justify-center !rounded-xl !text-[13px] sm:w-auto"
          >
            Start free mock
          </Link>
        </aside>

        <p className="mt-8 text-[14px] leading-relaxed text-ink/70">
          More article sections…
        </p>
        <div className="mt-3 h-32 rounded-lg border border-dashed border-ink/15 bg-sand/30" />

        <aside className="mt-8 rounded-xl border border-teal/30 bg-[color-mix(in_srgb,var(--teal)_10%,rgb(var(--paper-rgb)))] px-4 py-4">
          <p className="font-body text-[14px] font-semibold text-ink">
            Test yourself on risk management: free PMQ mock
          </p>
          <Link
            href="/free-mock-exam/apm-pmq"
            className="btn btn-primary mt-3 inline-flex min-h-11 w-full items-center justify-center !rounded-xl !text-[13px] sm:w-auto"
          >
            Start free mock
          </Link>
        </aside>

        <section className="mt-10 border-t border-ink/10 pt-6" aria-labelledby="related">
          <h3
            id="related"
            className="font-body text-[13px] font-semibold tracking-tight text-ink"
          >
            Related topics
          </h3>
          <ul className="mt-3 grid gap-2" role="list">
            {RELATED.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex min-h-11 items-center rounded-lg border border-ink/10 px-3 text-[14px] text-ink hover:border-ink/20 hover:bg-sand/40"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </article>

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 px-3 py-2.5 backdrop-blur sm:hidden">
        <Link
          href="/free-mock-exam/apm-pmq"
          className="btn btn-primary flex min-h-11 w-full items-center justify-center !rounded-xl !text-[13px]"
        >
          Free mock: risk management
        </Link>
      </div>
    </main>
  );
}

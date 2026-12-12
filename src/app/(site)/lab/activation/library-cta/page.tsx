import type { Metadata } from "next";
import Link from "next/link";
import { productActionPrimary } from "@/components/ui/semantic";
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

/** Item 4: one mid-article CTA + related links + sticky mobile bar. */
export default function LibraryCtaPreviewPage() {
  return (
    <main className="relative min-h-[100dvh] bg-paper pb-24">
      <div className="wrap py-6">
        <p className="text-[12px] font-medium tracking-tight text-olive">
          Preview · item 4 · example topic: risk
        </p>
        <h1 className="mt-1.5 font-display text-[1.25rem] font-bold tracking-[-0.03em] text-ink">
          Library topic CTA
        </h1>
        <p className="mt-2 max-w-[40ch] text-[14px] text-ink/65">
          Mid-article and end-of-article cards (headline and button say different
          things). Sticky bar on phone only.
        </p>
        <p className="mt-2 text-[13px] text-ink/50">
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
          First section of the article would sit here.
        </p>

        <aside className="mt-6 rounded-xl border border-teal/25 bg-[color-mix(in_srgb,var(--teal)_8%,rgb(var(--paper-rgb)))] px-4 py-4">
          <p className="font-body text-[14px] font-semibold text-ink">
            Test yourself on risk management
          </p>
          <p className="mt-1 font-body text-[13px] leading-snug text-ink/60">
            15 questions. Instant score. No account needed to start.
          </p>
          <Link
            href="/free-mock-exam/apm-pmq"
            className={`${productActionPrimary} mt-3 w-full sm:w-auto`}
          >
            Start the free mock
          </Link>
        </aside>

        <p className="mt-8 text-[14px] leading-relaxed text-ink/70">
          More article sections…
        </p>
        <div className="mt-3 h-32 rounded-lg border border-dashed border-ink/15 bg-sand/30" />

        <aside className="mt-8 rounded-xl border border-teal/25 bg-[color-mix(in_srgb,var(--teal)_8%,rgb(var(--paper-rgb)))] px-4 py-4">
          <p className="font-body text-[14px] font-semibold text-ink">
            Test yourself on risk management
          </p>
          <p className="mt-1 font-body text-[13px] leading-snug text-ink/60">
            15 questions. Instant score. No account needed to start.
          </p>
          <Link
            href="/free-mock-exam/apm-pmq"
            className={`${productActionPrimary} mt-3 w-full sm:w-auto`}
          >
            Start the free mock
          </Link>
        </aside>

        <section
          className="mt-10 border-t border-ink/10 pt-6"
          aria-labelledby="related"
        >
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
                  className="flex min-h-11 items-center rounded-lg border border-black/[0.08] px-3 text-[14px] text-ink hover:bg-sand/40"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </article>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.08] bg-paper/95 px-3 py-2.5 backdrop-blur sm:hidden">
        <Link
          href="/free-mock-exam/apm-pmq"
          className={`${productActionPrimary} w-full`}
        >
          Mock: risk management
        </Link>
      </div>
    </main>
  );
}

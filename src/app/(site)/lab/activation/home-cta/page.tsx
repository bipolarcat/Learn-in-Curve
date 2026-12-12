import type { Metadata } from "next";
import Link from "next/link";
import { FreeMockExamLink } from "@/components/FreeMockExamLink";
import { ExploreCoursesLink } from "@/components/ExploreCoursesLink";
import { stampCtaTealFlat } from "@/components/stamp-chip";
import { marketingActionSecondary } from "@/components/ui/semantic";
import { buildTitle } from "@/lib/seo/title";

export const metadata: Metadata = {
  title: buildTitle("Preview: mobile home CTA"),
  robots: { index: false, follow: false },
};

const PRIMARY =
  `${stampCtaTealFlat} min-h-11 !w-full justify-center !normal-case !text-[14px] !font-semibold !tracking-[-0.01em]`;

const SECONDARY_TEXT =
  "inline-flex min-h-11 w-full items-center justify-center text-[13px] font-medium text-ink/55 underline decoration-ink/20 underline-offset-2";

/**
 * Item 3: on a phone, first screen = one real button (free mock).
 * Explore becomes a quiet text link, not a second big button.
 */
export default function HomeCtaPreviewPage() {
  return (
    <main className="min-h-[100dvh] bg-paper pb-10">
      <div className="wrap py-6">
        <p className="text-[12px] font-medium tracking-tight text-olive">
          Preview · item 3 · phone width
        </p>
        <h1 className="mt-1.5 font-display text-[1.25rem] font-bold tracking-[-0.03em] text-ink">
          Mobile home: one main button
        </h1>
        <p className="mt-2 max-w-[40ch] text-[14px] leading-relaxed text-ink/65">
          Today the phone shows two big buttons. Proposal: only the free mock
          is a button. Explore courses is a text link under it.
        </p>
        <p className="mt-2 text-[13px] text-ink/50">
          <Link
            href="/lab/activation"
            className="underline decoration-ink/25 underline-offset-2"
          >
            All previews
          </Link>
          {" · "}
          <Link href="/" className="underline decoration-ink/25 underline-offset-2">
            Live home
          </Link>
        </p>
      </div>

      <div className="mx-auto grid max-w-[24rem] gap-6 px-4 sm:max-w-[52rem] sm:grid-cols-2">
        <section
          aria-label="Today"
          className="rounded-xl border border-black/[0.08] bg-sand/40 px-4 py-5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink/45">
            Today
          </p>
          <p className="mt-4 text-center font-display text-[1.35rem] font-semibold leading-tight text-ink">
            PFQ or PMQ.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <FreeMockExamLink
              className={PRIMARY}
              from="home"
              href="/free-mock-exam/apm-pmq"
              label="Try the free PMQ mock"
              location="lab_activation_home_before"
              freeMockCta={{ location: "lab_activation_home_before" }}
            />
            <ExploreCoursesLink
              className={`${marketingActionSecondary} !w-full justify-center !normal-case !text-[13px] !font-semibold`}
              label="Explore Courses"
              showArrow={false}
            />
          </div>
          <p className="mt-3 text-center text-[12px] text-ink/45">
            Two equal-looking buttons
          </p>
        </section>

        <section
          aria-label="Proposed"
          className="rounded-xl border border-teal/30 bg-[color-mix(in_srgb,var(--teal)_8%,rgb(var(--paper-rgb)))] px-4 py-5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-teal">
            Proposed
          </p>
          <p className="mt-4 text-center font-display text-[1.35rem] font-semibold leading-tight text-ink">
            PFQ or PMQ.
          </p>
          <div className="mt-6 flex flex-col gap-1">
            <FreeMockExamLink
              className={PRIMARY}
              from="home"
              href="/free-mock-exam/apm-pmq"
              label="Try the free PMQ mock"
              location="lab_activation_home_after"
              freeMockCta={{ location: "lab_activation_home_after" }}
            />
            <ExploreCoursesLink
              className={SECONDARY_TEXT}
              label="Explore courses"
              showArrow={false}
            />
          </div>
          <p className="mt-3 text-center text-[12px] text-teal/80">
            One button. Explore is a link.
          </p>
        </section>
      </div>
    </main>
  );
}

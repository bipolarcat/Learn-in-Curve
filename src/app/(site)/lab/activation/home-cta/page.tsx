import type { Metadata } from "next";
import Link from "next/link";
import { FreeMockExamLink } from "@/components/FreeMockExamLink";
import { ExploreCoursesLink } from "@/components/ExploreCoursesLink";
import {
  stampCtaTealFlat,
} from "@/components/stamp-chip";
import { marketingActionSecondary } from "@/components/ui/semantic";
import { buildTitle } from "@/lib/seo/title";

export const metadata: Metadata = {
  title: buildTitle("Preview: mobile home CTA"),
  robots: { index: false, follow: false },
};

const PRIMARY =
  `${stampCtaTealFlat} min-h-11 !w-full justify-center !normal-case !text-[14px] !font-semibold !tracking-[-0.01em]`;

const SECONDARY =
  `${marketingActionSecondary} min-h-11 !w-full justify-center !normal-case !text-[13px] !font-medium !tracking-[-0.01em] !opacity-90`;

/**
 * Design preview for activation item 3 — phone-first home CTAs.
 * Resize to 375px or open on your phone.
 */
export default function HomeCtaPreviewPage() {
  return (
    <main className="min-h-[100dvh] bg-paper">
      <div className="wrap py-6">
        <p className="text-[12px] font-medium tracking-tight text-olive">
          Preview · item 3 · aim for 375px width
        </p>
        <h1 className="mt-1.5 font-display text-[1.25rem] font-bold tracking-[-0.03em] text-ink">
          Mobile first screen
        </h1>
        <p className="mt-1.5 max-w-[40ch] text-[13px] leading-relaxed text-ink/60">
          Proposal: one primary button in the first viewport. Explore Courses
          stays, but clearly secondary.{" "}
          <Link
            href="/lab/activation"
            className="underline decoration-ink/25 underline-offset-2"
          >
            All previews
          </Link>
        </p>
      </div>

      {/* Simulated first viewport */}
      <section
        aria-label="Proposed first viewport"
        className="mx-auto flex min-h-[70dvh] w-full max-w-[24rem] flex-col border-x border-ink/10 bg-[color-mix(in_srgb,var(--sand)_55%,rgb(var(--paper-rgb)))] px-4 pb-8 pt-6 sm:max-w-[28rem]"
      >
        <p className="text-center font-body text-[13px] font-bold tracking-[0.1em] text-teal">
          Project Management Exam Revision
        </p>
        <h2 className="mt-3 text-balance text-center font-display text-[1.85rem] font-semibold leading-[1.1] tracking-[-0.03em] text-ink">
          PFQ or PMQ.
          <br />
          Wherever you are on the{" "}
          <span className="italic text-orange">curve.</span>
        </h2>
        <p className="mx-auto mt-3 max-w-[28ch] text-center font-body text-[14px] leading-relaxed text-ink/75">
          Stop re-reading. Start revising with 1,000+ practice questions and
          full mock exams.
        </p>

        <div className="mt-auto flex w-full flex-col gap-2.5 pt-8">
          <FreeMockExamLink
            className={PRIMARY}
            from="home"
            href="/free-mock-exam/apm-pmq"
            label="Try the free PMQ mock"
            location="lab_activation_home"
            freeMockCta={{ location: "lab_activation_home" }}
          />
          <ExploreCoursesLink
            className={SECONDARY}
            label="Explore courses"
            showArrow={false}
          />
        </div>
      </section>

      <p className="wrap mt-6 pb-10 text-center text-[12px] text-ink/45">
        Compare with live home:{" "}
        <Link href="/" className="underline underline-offset-2">
          /
        </Link>
      </p>
    </main>
  );
}

"use client";

import { useReducedMotion } from "framer-motion";
import { HeroAnimalsScene } from "@/components/HeroAnimalsScene";
import { ExploreCoursesLink } from "@/components/ExploreCoursesLink";
import { FreeMockExamLink } from "@/components/FreeMockExamLink";
import { stampCtaTealFlat } from "@/components/stamp-chip";
import { AvatarCircles } from "@/components/ui/avatar-circles";
import { marketingActionSecondary } from "@/components/ui/semantic";
import { BouncingText } from "@/components/ui/bouncing-text";
import { AVATARS } from "@/lib/avatars";

/** Primary hero CTA: the free PMQ mock. Full width on a phone. */
const HERO_MOCK_CTA =
  `${stampCtaTealFlat} min-h-11 !w-full justify-center !normal-case !text-[13px] !font-semibold !tracking-[-0.01em] sm:!w-auto sm:!text-[14px]`;

/** Secondary on sm+: same chrome as before. On phone: quiet text link. */
const HERO_COURSE_CTA_DESKTOP =
  `${marketingActionSecondary} hidden min-h-11 !w-auto justify-center !normal-case !text-[14px] !font-semibold !tracking-[-0.01em] sm:inline-flex`;

const HERO_COURSE_CTA_MOBILE =
  "inline-flex min-h-11 w-full items-center justify-center text-[13px] font-medium text-ink/55 underline decoration-ink/20 underline-offset-2 sm:hidden";

/** Four doodle avatars for the hero trust row (not the full set). */
const HERO_TRUST_AVATAR_IDS = AVATARS.slice(0, 4).map((a) => a.id);

const HEADLINE = "PFQ or PMQ. Wherever you are on the curve.";
const SUBCOPY =
  "Stop re-reading. Start revising with 1,000+ practice questions and full mock exams for the APM PFQ and PMQ.";
const EYEBROW = "Project Management Exam Revision";

/** Category line - lab style: body bold teal, open tracking (static). */
function CategoryStamp() {
  return (
    <p className="text-center font-body text-[15px] font-bold leading-none tracking-[0.12em] text-teal sm:text-[19px] sm:tracking-[0.1em]">
      {EYEBROW}
    </p>
  );
}

/**
 * “curve.” - short ease-out settle (no bounce/elastic overshoot).
 * Reduced-motion / persist paths unchanged.
 */
function CurveAccent() {
  const reduce = useReducedMotion();

  if (reduce) {
    return <span className="inline italic text-orange">curve.</span>;
  }

  return (
    <span className="inline-block overflow-visible pb-[0.12em] italic text-orange">
      <BouncingText
        className="inline-block"
        repeat={false}
        persist
        fromY={-8}
      >
        curve
      </BouncingText>
      .
    </span>
  );
}

function Headline() {
  return (
    <h1
      id="home-brand-hero-title"
      className="overflow-visible text-balance font-display text-[clamp(2.05rem,5.2vw,3.65rem)] font-semibold leading-[1.18] tracking-[-0.03em] text-ink sm:leading-[1.1]"
      aria-label={HEADLINE}
    >
      <span aria-hidden className="inline overflow-visible">
        PFQ or PMQ.
        <br />
        Wherever you are on{" "}
        {/* Mobile: keep “on” on line 2; break before “the curve.” */}
        <br className="sm:hidden" />
        the <CurveAccent />
      </span>
    </h1>
  );
}

/**
 * Home brand hero - animals + copy; only “curve” animates in the headline.
 * Two ranked CTAs: free PMQ mock (primary) + Explore Courses (secondary).
 */
export function HomeBrandHero() {
  return (
    <section
      id="home-brand-hero"
      aria-labelledby="home-brand-hero-title"
      className="hero relative overflow-x-clip overflow-y-visible pb-4 pt-4 sm:pb-5 sm:pt-6 lg:pb-6 lg:pt-8"
    >
      <div className="relative">
        <div className="wrap relative z-[1]">
          <div className="mx-auto flex w-full max-w-[min(100%,52rem)] flex-col items-center text-center xl:max-w-[58rem]">
            {/* Move animals only via margin - do not touch HeroAnimalsScene motion. */}
            <div className="relative mb-4 w-full sm:mb-5 [&_[data-hero-animals]]:!mb-0">
              <HeroAnimalsScene />
            </div>

            <div className="flex w-full flex-col items-center gap-2 sm:gap-2.5">
              <CategoryStamp />
              <Headline />
            </div>

            <p className="mx-auto mt-3.5 max-w-[36rem] text-pretty font-body text-[clamp(13.5px,4.2vw,16px)] leading-relaxed text-ink/80 sm:mt-4 sm:max-w-[42rem] sm:text-[18px]">
              {SUBCOPY}
            </p>
          </div>
        </div>
      </div>

      <div className="wrap relative z-10">
        <div className="mx-auto mt-3 flex w-full max-w-[58rem] flex-col items-center sm:mt-3.5">
          <div className="hero-ctas flex w-full flex-col items-stretch justify-center gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <FreeMockExamLink
              className={HERO_MOCK_CTA}
              from="home"
              href="/free-mock-exam/apm-pmq"
              label="Try the free PMQ mock"
              location="home_hero"
              freeMockCta={{ location: "home_hero" }}
            />
            <ExploreCoursesLink
              className={HERO_COURSE_CTA_MOBILE}
              label="Explore courses"
              showArrow={false}
            />
            <ExploreCoursesLink
              className={HERO_COURSE_CTA_DESKTOP}
              label="Explore Courses"
              showArrow={false}
            />
          </div>
          <div className="mt-3.5 flex w-full flex-col items-center gap-2 sm:mt-4 sm:gap-2.5">
            <p className="font-body text-[12px] font-semibold tracking-tight text-ink/65 sm:text-[13px]">
              Trusted by 200+ learners
            </p>
            <AvatarCircles
              className="mt-0.5"
              avatarIds={HERO_TRUST_AVATAR_IDS}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

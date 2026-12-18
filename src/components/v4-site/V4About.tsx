import Image from "next/image";
import { V4PeachCircle } from "@/components/v4-site/shapes";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2";

const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/simsamaarshened";

export function V4About() {
  return (
    <V4SiteFrame>
      <section className={`relative mx-auto max-w-[1280px] pb-20 pt-12 ${pad}`}>
        <V4PeachCircle className="absolute right-[clamp(20px,5vw,80px)] top-2.5 size-[160px] sm:size-[240px]" />
        <svg
          aria-hidden
          viewBox="0 0 400 120"
          className="pointer-events-none absolute right-[80px] top-[150px] hidden w-[340px] md:block"
          fill="none"
        >
          <path
            className="v4-site-draw"
            d="M6 110 C 90 106, 140 80, 180 50 S 300 10, 394 8"
            stroke="var(--v4-ink)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <div className="relative flex max-w-[820px] flex-col gap-5">
          <span className="w-fit rounded-full border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] px-3.5 py-2 text-[14px] font-semibold text-[color:var(--v4-green)]">
            About Learn in Curve
          </span>
          <h1 className="m-0 font-v4-display text-[clamp(40px,5vw,66px)] font-extrabold leading-[1.02] tracking-[-0.04em]">
            Walk into your exam with{" "}
            <span className="text-[color:var(--v4-orange)]">confidence</span>,
            not uncertainty.
          </h1>
          <p className="m-0 max-w-[640px] text-[19px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            An AI-powered education platform helping project managers stay
            ahead of the curve.
          </p>
        </div>
      </section>

      <section
        className={`mx-auto flex max-w-[1280px] flex-wrap items-stretch gap-5 pb-24 ${pad}`}
      >
        <article className="flex min-w-[min(100%,320px)] flex-1 basis-[320px] flex-col gap-3.5 rounded-[28px] bg-[color:var(--v4-peach)] p-8 text-[color:var(--v4-ink)]">
          <span className="text-[14px] font-bold tracking-[0.04em]">VISION</span>
          <span className="font-v4-display text-[24px] font-extrabold leading-[1.2]">
            Professional learning shouldn&apos;t feel overwhelming, expensive,
            or impossible to fit into a busy life.
          </span>
          <p className="m-0 text-[16px] leading-[1.6]">
            We believe anyone with the ambition to grow their career should
            have access to clear, practical, and effective learning tools.
          </p>
          <p className="m-0 text-[16px] leading-[1.6]">
            Learn in Curve exists to transform the way professionals prepare
            for qualifications by turning complex material into structured
            learning journeys that fit around real work, real commitments, and
            real life.
          </p>
        </article>
        <article className="flex min-w-[min(100%,320px)] flex-1 basis-[320px] flex-col gap-3.5 rounded-[28px] bg-[color:var(--v4-green)] p-8 text-[color:var(--v4-ground)]">
          <span className="text-[14px] font-bold tracking-[0.04em] text-[color:var(--v4-peach)]">
            GOAL
          </span>
          <span className="font-v4-display text-[24px] font-extrabold leading-[1.2]">
            Our goal is simple: help you walk into your exam with confidence,
            not uncertainty.
          </span>
          <p className="m-0 text-[16px] leading-[1.6] text-[color:var(--v4-site-link)]">
            Every part of Learn in Curve is designed around one outcome:
            helping you understand the material, build your knowledge, test
            your progress, and achieve your qualification.
          </p>
          <p className="m-0 text-[16px] leading-[1.6] text-[color:var(--v4-site-link)]">
            No endless slides. No overwhelming textbooks. Just focused learning
            that moves you closer to passing.
          </p>
        </article>
        <article className="flex min-w-[min(100%,320px)] flex-1 basis-[320px] flex-col gap-3.5 rounded-[28px] border-[1.5px] border-[color:var(--v4-ink)] bg-white p-8 text-[color:var(--v4-ink)]">
          <span className="text-[14px] font-bold tracking-[0.04em] text-[color:var(--v4-green)]">
            VALUES
          </span>
          <span className="font-v4-display text-[24px] font-extrabold leading-[1.2]">
            We believe learning should be honest, useful, and built around the
            learner, not the business model.
          </span>
          <p className="m-0 text-[16px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            That means creating genuinely valuable free resources, being
            transparent about what is included, and building features that
            solve real problems rather than adding unnecessary complexity.
          </p>
          <p className="m-0 text-[16px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            We don&apos;t chase hype. We focus on building tools that
            genuinely help people learn, grow, and succeed.
          </p>
        </article>
      </section>

      <section className="border-y border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)]">
        <div
          className={`mx-auto flex max-w-[1280px] flex-wrap items-center gap-14 py-24 ${pad}`}
        >
          <div className="relative min-w-[min(100%,280px)] flex-[0_1_380px]">
            <div
              aria-hidden
              className="absolute -left-[18px] -top-[18px] h-full w-full -rotate-[4deg] rounded-[32px] bg-[color:var(--v4-orange)]"
            />
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px] border-[1.5px] border-[color:var(--v4-ink)] bg-[color:var(--v4-sage-line)]">
              <Image
                src="/brand/sim-profile.jpg"
                alt="Sim Samaar Shened, founder of Learn in Curve"
                fill
                priority
                sizes="(max-width: 640px) 100vw, 380px"
                className="object-cover object-top"
              />
            </div>
          </div>
          <div className="flex min-w-[min(100%,440px)] flex-1 basis-[440px] flex-col gap-[18px]">
            <h2 className="m-0 font-v4-display text-[clamp(32px,3.4vw,46px)] font-extrabold leading-[1.05] tracking-[-0.035em]">
              Hi, I&apos;m Sim.
            </h2>
            <p className="m-0 text-[18px] leading-[1.7] text-[color:var(--v4-ink)]">
              Hi, I&apos;m Sim. I&apos;m a project management professional who
              trained as an architect before moving into the delivery of major
              infrastructure and rail programmes in London. I hold an MSc in
              Construction Project Management from Heriot-Watt University,
              Edinburgh and the APM Project Management Qualification.
            </p>
            <p className="m-0 text-[18px] leading-[1.7] text-[color:var(--v4-ink)]">
              I founded Learn in Curve after experiencing first-hand how
              expensive, time-consuming, and inaccessible professional learning
              can be. While managing complex projects and working towards
              industry certifications, I saw an opportunity to use AI to make
              learning more personalised, practical, and genuinely effective.
            </p>
            <p className="m-0 text-[18px] leading-[1.7] text-[color:var(--v4-ink)]">
              For me, the biggest benefit of AI is simple: learning is now at
              your fingertips. You no longer need to search through endless
              pages or watch a two-hour YouTube video just to understand one
              small topic. Ask a question, explore an idea, and get to the
              answer in minutes.
            </p>
            <p className="m-0 text-[18px] leading-[1.7] text-[color:var(--v4-ink)]">
              What started as a tool to solve my own challenges has grown into
              Learn in Curve, an AI-first learning platform built to help
              professionals master new skills, earn certifications, and
              accelerate their careers.
            </p>
            <p className="m-0 mt-2 font-v4-wordmark text-[26px] font-semibold italic text-[color:var(--v4-orange)]">
              Exceptional learning should be accessible to everyone.
            </p>
            <span className="font-v4-wordmark text-[22px] font-semibold">
              Sim Samaar Shened, Founder, Learn in Curve
            </span>
            <a
              href={FOUNDER_LINKEDIN}
              target="_blank"
              rel="noopener noreferrer"
              className={`v4-site-tap inline-flex min-h-11 w-fit items-center rounded-xl bg-[color:var(--v4-ink)] px-[22px] py-3.5 text-[16px] font-semibold text-white no-underline ${focusRing}`}
            >
              Connect with Sim
            </a>
          </div>
        </div>
      </section>
    </V4SiteFrame>
  );
}

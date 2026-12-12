import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AvatarCircles } from "@/components/ui/avatar-circles";
import { FreeMockExamLink } from "@/components/FreeMockExamLink";
import { ExploreCoursesLink } from "@/components/ExploreCoursesLink";
import { HomeFaq } from "@/components/HomeFaq";
import { HomeFounderStrip } from "@/components/HomeFounderStrip";
import { stampCtaTealFlat } from "@/components/stamp-chip";
import { AVATARS } from "@/lib/avatars";
import { buildTitle } from "@/lib/seo/title";

export const metadata: Metadata = {
  title: buildTitle("Lab: Podia-style home"),
  robots: { index: false, follow: false },
};

const HERO_MOCK_CTA = `${stampCtaTealFlat} min-h-12 !w-full justify-center !normal-case !text-[15px] !font-semibold !tracking-[-0.01em] sm:!w-auto sm:!px-7`;

const TRUST_IDS = AVATARS.map((a) => a.id);

const PILLARS = [
  {
    eyebrow: "Free mock",
    title: "See where you stand in 15 questions",
    body: "Real PMQ-style formats. Instant score. Topic breakdown when you want it. No account required to start.",
    href: "/free-mock-exam/apm-pmq",
    cta: "Try the free PMQ mock",
    image: "/Landing page/Learn the full syllabus/1.png",
    imageAlt: "PMQ practice question on Learn in Curve",
  },
  {
    eyebrow: "Course",
    title: "Revise the syllabus in a clear path",
    body: "Orient, learn, quiz, and seal each learning objective. Built for short sessions around a day job.",
    href: "/courses/pmq-in-5-days",
    cta: "Open PMQ in 5 Days",
    image: "/Landing page/Learn the full syllabus/3.png",
    imageAlt: "Learning objective pathway on Learn in Curve",
  },
  {
    eyebrow: "Sly",
    title: "Ask when you are stuck",
    body: "Exam-scoped answers, not generic PM chat. Try a few questions free, then keep going with Solo or AI Pro.",
    href: "/sly",
    cta: "Meet Sly",
    image: "/Landing page/Learn the full syllabus/5.png",
    imageAlt: "Sly AI tutor on Learn in Curve",
  },
] as const;

/**
 * Lab preview: Podia-inspired information architecture on LIC brand.
 * Structure from Podia (space, proof, product visual, one job per section).
 * Visual language stays LIC (cream, orange, teal, Fraunces/Figtree).
 * Not live until Sim approves replacing `/`.
 */
export default function PodiaHomeLabPage() {
  return (
    <main className="min-h-[100dvh] bg-cream text-ink">
      <div className="wrap border-b border-black/[0.06] py-4">
        <p className="text-[12px] font-medium tracking-tight text-olive">
          Lab · Podia-style home · not live
        </p>
        <p className="mt-1 max-w-[48ch] text-[13px] leading-snug text-ink/60">
          Taking Podia&apos;s rhythm (hero + proof + product sections + founder +
          FAQ + close), not Podia&apos;s colours.{" "}
          <Link href="/" className="font-semibold text-orange underline-offset-2 hover:underline">
            Live home
          </Link>
        </p>
      </div>

      {/* Hero - one promise, one primary CTA, product visual */}
      <section className="wrap pb-12 pt-8 sm:pb-16 sm:pt-12">
        <div className="mx-auto grid max-w-[68rem] items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12">
          <div className="text-center lg:text-left">
            <p className="font-body text-[13px] font-bold tracking-[0.1em] text-teal uppercase">
              APM PMQ and PFQ revision
            </p>
            <h1 className="mt-3 text-balance font-display text-[clamp(2.25rem,5vw,3.75rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
              Stop re-reading.
              <br />
              Start revising that{" "}
              <span className="italic text-orange">works</span>.
            </h1>
            <p className="mx-auto mt-4 max-w-[36ch] text-pretty font-body text-[16px] leading-relaxed text-ink/75 lg:mx-0 sm:text-[18px]">
              Free mock, structured lessons, and Sly when you get stuck. Built
              for the APM exams - not generic project-management fluff.
            </p>
            <div className="mt-7 flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:justify-start sm:justify-center">
              <FreeMockExamLink
                className={HERO_MOCK_CTA}
                from="home"
                href="/free-mock-exam/apm-pmq"
                label="Try the free PMQ mock"
                location="home_hero"
                freeMockCta={{ location: "home_hero" }}
              />
              <ExploreCoursesLink
                className="inline-flex min-h-12 items-center justify-center px-2 text-[14px] font-semibold text-ink/70 underline decoration-ink/20 underline-offset-4 hover:text-ink"
                label="Explore courses"
                showArrow={false}
              />
            </div>
            <div className="mt-6 flex flex-col items-center gap-2 sm:flex-row sm:gap-3 lg:justify-start">
              <AvatarCircles avatarIds={TRUST_IDS} />
              <p className="font-body text-[13px] font-semibold text-ink/65">
                Trusted by 200+ learners
              </p>
            </div>
          </div>

          <ProductScoreVisual />
        </div>
      </section>

      {/* Proof strip */}
      <section className="border-y border-black/[0.06] bg-paper/80">
        <div className="wrap grid gap-6 py-8 sm:grid-cols-3 sm:gap-4 sm:py-10">
          {[
            { k: "200+", v: "learners revising with LIC" },
            { k: "15 Q", v: "free PMQ mock to start" },
            { k: "£20", v: "Pro one-off if you want more" },
          ].map((stat) => (
            <div key={stat.k} className="text-center sm:text-left">
              <p className="font-display text-[2rem] font-bold tracking-[-0.04em] text-ink">
                {stat.k}
              </p>
              <p className="mt-1 font-body text-[14px] text-ink/60">{stat.v}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Product pillars - alternating, one job each */}
      <section className="wrap space-y-16 py-14 sm:space-y-20 sm:py-20">
        <div className="mx-auto max-w-[40rem] text-center">
          <h2 className="font-display text-[clamp(1.5rem,3.2vw,2.15rem)] font-bold tracking-[-0.03em] text-ink">
            Everything you need to revise properly
          </h2>
          <p className="mt-3 font-body text-[15px] leading-relaxed text-ink/65">
            Mock first. Course when you are ready. Sly when a topic will not
            stick.
          </p>
        </div>

        {PILLARS.map((pillar, i) => {
          const flip = i % 2 === 1;
          return (
            <article
              key={pillar.title}
              className={`mx-auto grid max-w-[64rem] items-center gap-8 lg:grid-cols-2 lg:gap-12 ${
                flip ? "lg:[&>*:first-child]:order-2" : ""
              }`}
            >
              <div className={flip ? "lg:pl-4" : "lg:pr-4"}>
                <p className="font-body text-[12px] font-bold tracking-[0.08em] text-teal uppercase">
                  {pillar.eyebrow}
                </p>
                <h3 className="mt-2 font-display text-[clamp(1.35rem,2.6vw,1.85rem)] font-bold tracking-[-0.03em] text-ink">
                  {pillar.title}
                </h3>
                <p className="mt-3 max-w-[40ch] font-body text-[15px] leading-relaxed text-ink/70">
                  {pillar.body}
                </p>
                <Link
                  href={pillar.href}
                  className="mt-5 inline-flex min-h-11 items-center font-body text-[14px] font-semibold text-orange underline-offset-4 hover:underline"
                >
                  {pillar.cta}
                </Link>
              </div>
              <div className="relative aspect-[16/11] overflow-hidden rounded-2xl border border-black/[0.08] bg-sand/40 shadow-[0_12px_40px_rgb(var(--ink-rgb)_/_0.08)]">
                <Image
                  src={pillar.image}
                  alt={pillar.imageAlt}
                  fill
                  className="object-cover object-top"
                  sizes="(max-width: 1024px) 100vw, 32rem"
                />
              </div>
            </article>
          );
        })}
      </section>

      <HomeFounderStrip />

      <HomeFaq />

      {/* Close - Podia-style final ask */}
      <section className="border-t border-black/[0.06] bg-ink text-cream">
        <div className="wrap py-14 text-center sm:py-16">
          <h2 className="font-display text-[clamp(1.5rem,3.4vw,2.25rem)] font-bold tracking-[-0.03em]">
            Ready when you are
          </h2>
          <p className="mx-auto mt-3 max-w-[36ch] font-body text-[15px] leading-relaxed text-cream/70">
            Start with the free PMQ mock. Upgrade only if the course earns it.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <FreeMockExamLink
              className={`${stampCtaTealFlat} min-h-12 !normal-case !text-[15px] !font-semibold`}
              from="home"
              href="/free-mock-exam/apm-pmq"
              label="Try the free PMQ mock"
              location="home_hero"
              freeMockCta={{ location: "home_hero" }}
            />
            <Link
              href="/auth/sign-up"
              className="inline-flex min-h-12 items-center justify-center px-3 text-[14px] font-semibold text-cream/80 underline decoration-cream/25 underline-offset-4 hover:text-cream"
            >
              Create a free account
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

/** Hero product visual - score-first mock UI (no mascot in the first viewport). */
function ProductScoreVisual() {
  return (
    <div
      className="relative mx-auto w-full max-w-[26rem] lg:max-w-none"
      aria-hidden
    >
      <div className="rounded-[1.35rem] border border-black/[0.08] bg-paper p-5 shadow-[0_20px_50px_rgb(var(--ink-rgb)_/_0.12)] sm:p-6">
        <p className="font-body text-[12px] font-medium tracking-tight text-olive">
          Mock complete
        </p>
        <p className="mt-2 font-display text-[3rem] font-bold leading-none tracking-[-0.05em] text-ink">
          73%
        </p>
        <p className="mt-2 font-body text-[14px] text-ink/65">
          11 of 15 correct. Pass mark for the real exam is 55%.
        </p>
        <div className="mt-5 space-y-2 border-t border-black/[0.08] pt-4">
          {[
            { label: "Life cycles", pct: 100 },
            { label: "Risk", pct: 67 },
            { label: "Stakeholders", pct: 50 },
          ].map((row) => (
            <div key={row.label} className="flex items-center gap-3">
              <span className="w-[6.5rem] shrink-0 font-body text-[12px] text-ink/70">
                {row.label}
              </span>
              <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/[0.08]">
                <div
                  className="h-full rounded-full bg-teal"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
              <span className="w-8 text-right font-body text-[12px] tabular-nums text-ink/55">
                {row.pct}%
              </span>
            </div>
          ))}
        </div>
        <p className="mt-4 font-body text-[12px] text-ink/45">
          This is the kind of result screen learners see after the free mock.
        </p>
      </div>
      <div
        className="pointer-events-none absolute -right-3 -top-3 hidden size-16 rounded-full bg-orange/15 blur-2xl sm:block"
        aria-hidden
      />
    </div>
  );
}

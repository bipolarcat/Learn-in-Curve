import Image from "next/image";
import Link from "next/link";
import { ExploreCoursesLink } from "@/components/ExploreCoursesLink";
import { FreeMockExamLink } from "@/components/FreeMockExamLink";
import { PfqStartLink } from "@/components/pfq/PfqStartLink";
import { PmqStartLink } from "@/components/PmqStartLink";
import { SlyTutorWindow } from "@/components/SlyTutorWindow";
import {
  V4ForestSquare,
  V4HandDrawnArrow,
  V4InkStar,
  V4PeachCircle,
  V4SageTile,
  V4SquiggleUnderline,
} from "@/components/v4-site/shapes";
import {
  V4ActivitySection,
  V4BankQuestion,
  V4HomeFaq,
  V4TopicRibbon,
} from "@/components/v4-site/home/V4HomeIslands";
import { PMQ_PRO_PRICE_CENTS } from "@/lib/courses/registry-data";
import { PFQ_PRICING_HREF } from "@/lib/pfq/constants";
import { formatGbp, PMQ_SLUG } from "@/lib/pmq/constants";
import { PMQ_PRICING_HREF } from "@/lib/pmq/pro-intent";
import { v4SiteLinks } from "@/components/v4-site/links";
import {
  SLY_DASHBOARD_HREF,
  slySignedInWindowCopy,
} from "@/lib/v4/sly-page-cta";
import {
  HOME_EXAMS,
  HOME_HERO,
  HOME_METHOD,
  HOME_MOCK_BAND,
  HOME_PILLARS,
  HOME_PLACES,
  HOME_SLY,
  HOME_TODAY,
} from "@/lib/v4-site/home-copy";

const pad =
  "mx-auto box-border w-full max-w-[1280px] px-[clamp(20px,5vw,80px)]";
const display =
  "m-0 font-v4-display font-extrabold leading-[1.02] tracking-[-0.035em]";
const accent =
  "font-v4-wordmark font-semibold italic tracking-[-0.02em] text-[color:var(--v4-orange)]";
const copy = "m-0 text-[18px] leading-[1.6] text-[color:var(--v4-site-copy)]";
const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2";
const primaryBtn = `v4-site-tap inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-action)] px-7 py-[18px] text-[17px] font-semibold text-white no-underline ${focus}`;
const secondaryBtn = `v4-site-tap inline-flex min-h-11 items-center rounded-[14px] border-2 border-[color:var(--v4-ink)] bg-white px-[26px] py-4 text-[17px] font-semibold text-[color:var(--v4-ink)] no-underline ${focus}`;

function Tick({ children }: { children: string }) {
  return (
    <li className="flex items-center gap-2.5 text-[16px]">
      <svg aria-hidden viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none">
        <path
          d="M4 13 L10 18 L20 6"
          stroke="var(--v4-green)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {children}
    </li>
  );
}

function StepArrow() {
  return (
    <svg aria-hidden viewBox="0 0 40 20" className="h-5 w-[34px] self-center" fill="none">
      <path
        d="M2 10 H 34 M 26 3 L 36 10 L 26 17"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function V4HomePage({
  isSignedIn,
  hasSlyAccess = false,
}: {
  isSignedIn: boolean;
  hasSlyAccess?: boolean;
}) {
  const courseHref = `/courses/${PMQ_SLUG}`;
  const signedInSly = isSignedIn
    ? slySignedInWindowCopy(hasSlyAccess)
    : null;

  return (
    <div data-v4-home data-v4-site className="overflow-x-clip bg-[color:var(--v4-ground)] font-v4-body text-[color:var(--v4-ink)]">
      <section className={`${pad} flex flex-wrap items-center gap-14 pb-6 pt-14`}>
        <div className="flex min-w-[min(100%,460px)] flex-1 flex-col items-start gap-6">
          <p className="m-0 text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--v4-green)]">
            {HOME_HERO.eyebrow}
          </p>
          <h1 className="m-0 leading-[0.98]">
            <span className={`${display} block text-[clamp(44px,5.2vw,72px)] tracking-[-0.045em]`}>
              {HOME_HERO.lineOne}
            </span>
            <span className={`relative mt-1.5 inline-block font-v4-wordmark text-[clamp(52px,6.2vw,88px)] font-semibold italic leading-[0.98] tracking-[-0.03em] text-[color:var(--v4-orange)]`}>
              {HOME_HERO.lineTwo}
              <V4SquiggleUnderline className="absolute -bottom-4 left-0 h-6 w-full" />
            </span>
          </h1>
          <p className={`${copy} max-w-[500px] text-[19px]`}>{HOME_HERO.sub}</p>
          {isSignedIn ? (
            <p className="m-0 text-[14px] font-bold text-[color:var(--v4-green)]">
              {HOME_HERO.signedIn}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3.5">
            <FreeMockExamLink
              className={primaryBtn}
              from="home"
              href="/free-mock-exam/apm-pmq"
              label={HOME_HERO.mock}
              location="home_hero"
              freeMockCta={{ location: "home_hero" }}
            />
            {isSignedIn ? (
              <Link href={courseHref} className={secondaryBtn}>
                {HOME_HERO.openCourse}
              </Link>
            ) : (
              <Link href={v4SiteLinks.startFree} className={secondaryBtn}>
                {HOME_HERO.startFree}
              </Link>
            )}
          </div>
          <ExploreCoursesLink
            className={`self-start border-b-2 border-[color:var(--v4-ink)] pb-0.5 text-[16px] font-semibold text-[color:var(--v4-ink)] no-underline ${focus}`}
            label={HOME_HERO.explore}
            showArrow={false}
          />
          <p className="m-0 flex flex-wrap gap-x-4 gap-y-1.5 text-[14px] text-[color:var(--v4-site-copy)]">
            <span className="font-bold text-[color:var(--v4-green)]">{HOME_HERO.trust}</span>
            <span>{HOME_HERO.noCard}</span>
          </p>
        </div>

        <div className="relative h-[560px] min-w-[min(100%,460px)] flex-1">
          <V4PeachCircle className="absolute right-0 top-0 h-[380px] w-[380px]" />
          <V4ForestSquare className="absolute bottom-[30px] left-2.5 h-[220px] w-[220px] rounded-[44px]" />
          <V4SageTile className="absolute bottom-[70px] right-2.5 h-[120px] w-[120px] [animation-delay:-1.2s]" />
          <V4HandDrawnArrow className="absolute left-0 top-0 w-[100px]" />
          <V4InkStar className="absolute -top-3 right-[60px] w-[54px]" />
          <div className="absolute left-1/2 top-[70px] ml-[max(-215px,-46%)] w-[min(430px,92%)] rounded-3xl border-[1.5px] border-[color:var(--v4-ink)] bg-white p-[26px] shadow-[0_28px_56px_rgb(30_23_19_/_0.18)]">
            <V4BankQuestion questionId="Q20" kicker="PMQ · Quiz" meta="LO1" />
          </div>
          <p className="absolute bottom-2.5 right-[30px] -rotate-3 rounded-full border-[1.5px] border-[color:var(--v4-ink)] bg-white px-4 py-2.5 font-v4-display text-[14px] font-extrabold">
            {HOME_HERO.sticker}
          </p>
        </div>
      </section>

      <V4TopicRibbon />

      <section className={`${pad} pt-[110px]`}>
        <div className="mb-11 flex flex-wrap items-start gap-10">
          <div className="flex min-w-[min(100%,420px)] flex-1 flex-col gap-3.5">
            <p className="m-0 text-[13px] font-bold tracking-[0.14em] text-[color:var(--v4-green)]">
              {HOME_METHOD.eyebrow}
            </p>
            <h2 className={`${display} text-[clamp(36px,4vw,56px)]`}>
              {HOME_METHOD.titleBefore}{" "}
              <span className={accent}>{HOME_METHOD.titleAccent}</span>{" "}
              {HOME_METHOD.titleAfter}
            </h2>
          </div>
          <div className={`${copy} flex min-w-[min(100%,420px)] flex-1 flex-col gap-3`}>
            <p className="m-0">
              {HOME_METHOD.testingLead}{" "}
              <b className="text-[color:var(--v4-ink)]">{HOME_METHOD.testingName}</b>.
            </p>
            <p className="m-0">{HOME_METHOD.paragraph}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {HOME_PILLARS.map((pillar) => (
            <article
              key={pillar.step}
              className="flex flex-col overflow-hidden rounded-[28px] border-[1.5px] border-[color:var(--v4-ink)] bg-white"
            >
              <div className={`relative h-[180px] ${pillar.plate}`}>
                <Image
                  src={pillar.src}
                  alt={pillar.alt}
                  fill
                  sizes="(min-width: 1024px) 360px, 100vw"
                  className={pillar.fit === "contain" ? "object-contain" : "object-cover"}
                />
              </div>
              <div className="flex flex-col gap-2.5 p-[26px]">
                <span className="font-v4-display text-[34px] font-extrabold text-[color:var(--v4-orange)]">
                  {pillar.step}
                </span>
                <h3 className="m-0 font-v4-display text-[24px] font-extrabold">{pillar.title}</h3>
                <p className="m-0 font-semibold">{pillar.lead}</p>
                <p className="m-0 text-[16px] leading-[1.6] text-[color:var(--v4-site-copy)]">
                  {pillar.body}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={`${pad} py-[110px]`}>
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <h2 className={`${display} max-w-[640px] text-[clamp(36px,4vw,54px)] leading-[1.04]`}>
            {HOME_PLACES.titleBefore}{" "}
            <span className={accent}>{HOME_PLACES.titleAccent}</span>
          </h2>
          <p className={`${copy} max-w-[440px]`}>{HOME_PLACES.sub}</p>
        </div>
        <div className="flex flex-wrap gap-6">
          <article className="min-w-[min(100%,380px)] flex-1 rounded-[32px] bg-[color:var(--v4-peach)] p-10">
            <p className="m-0 text-[14px] font-bold tracking-[0.04em]">{HOME_PLACES.courseKicker}</p>
            <h3 className="mb-3 mt-2.5 font-v4-display text-[34px] font-extrabold tracking-[-0.03em]">
              {HOME_PLACES.courseTitle}
            </h3>
            <p className="mb-7 mt-0 max-w-[420px] text-[17px] leading-[1.6]">{HOME_PLACES.courseBody}</p>
            <div className="flex flex-wrap items-center gap-2.5">
              {HOME_PLACES.courseSteps.map((step, index) => (
                <span key={step} className="contents">
                  {index > 0 ? <StepArrow /> : null}
                  <span
                    className={
                      step === "Quiz"
                        ? "rounded-full bg-[color:var(--v4-ink)] px-[19px] py-[11px] font-semibold text-white"
                        : "rounded-full border-[1.5px] border-[color:var(--v4-ink)] bg-white px-[18px] py-2.5 font-semibold"
                    }
                  >
                    {step}
                  </span>
                </span>
              ))}
            </div>
          </article>
          <article className="relative min-w-[min(100%,380px)] flex-1 overflow-hidden rounded-[32px] bg-[color:var(--v4-green)] p-10 text-[color:var(--v4-ground)]">
            <p className="m-0 text-[14px] font-bold tracking-[0.04em] text-[color:var(--v4-peach)]">
              {HOME_PLACES.practiceKicker}
            </p>
            <h3 className="mb-3 mt-2.5 font-v4-display text-[34px] font-extrabold tracking-[-0.03em]">
              {HOME_PLACES.practiceTitle}
            </h3>
            <p className="mb-7 mt-0 max-w-[420px] text-[17px] leading-[1.6] text-[color:var(--v4-site-link)]">
              {HOME_PLACES.practiceBody}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {HOME_PLACES.practiceSteps.map((step) => (
                <span
                  key={step}
                  className="rounded-xl bg-[color:var(--v4-ground)] px-4 py-2.5 font-semibold text-[color:var(--v4-ink)]"
                >
                  {step}
                </span>
              ))}
            </div>
            <svg aria-hidden viewBox="0 0 70 60" className="absolute right-9 top-[34px] w-[60px]" fill="none">
              <path
                d="M8 32 L26 50 L62 10"
                stroke="var(--v4-peach)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </article>
        </div>
      </section>

      <V4ActivitySection isSignedIn={isSignedIn} />

      <section className={`${pad} flex flex-wrap items-center gap-14 pb-10 pt-[110px]`}>
        <div className="flex min-w-[min(100%,360px)] flex-1 flex-col gap-[18px]">
          <h2 className={`${display} text-[clamp(34px,3.6vw,48px)] leading-[1.05]`}>
            {HOME_TODAY.titleBefore}{" "}
            <span className="relative whitespace-nowrap text-[color:var(--v4-orange)]">
              {HOME_TODAY.titleAccent}
              <svg aria-hidden viewBox="0 0 320 24" className="absolute -bottom-2.5 left-0 h-4 w-full" fill="none">
                <path
                  d="M4 16 C 60 6, 120 4, 180 10 S 290 18, 316 8"
                  stroke="var(--v4-ink)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            .
          </h2>
          <p className={copy}>{HOME_TODAY.body}</p>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {HOME_TODAY.ticks.map((tick) => (
              <Tick key={tick}>{tick}</Tick>
            ))}
          </ul>
        </div>
        <div className="relative min-h-[470px] min-w-[min(100%,520px)] flex-[1.3]">
          <V4PeachCircle className="absolute -top-2.5 right-5 h-[300px] w-[300px]" />
          <V4InkStar className="absolute left-0 top-0 w-11" />
          <div className="relative ml-0 mt-9 flex overflow-hidden rounded-[28px] border-[1.5px] border-[color:var(--v4-ink)] bg-[color:var(--v4-ground)] shadow-[0_30px_60px_rgb(30_23_19_/_0.18)] sm:ml-[30px]">
            <div className="hidden w-[150px] shrink-0 flex-col gap-2 border-r border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] px-3.5 py-[18px] text-[13px] font-semibold sm:flex">
              <span className="mb-2 font-v4-wordmark text-[16px]">Learn in Curve</span>
              {["Dashboard", "Course", "Sly", "Practice", "You"].map((item) => (
                <span
                  key={item}
                  className={
                    item === "Dashboard"
                      ? "rounded-[10px] bg-white px-2.5 py-2"
                      : "px-2.5 py-2"
                  }
                >
                  {item}
                </span>
              ))}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-3.5 p-[22px]">
              <div className="flex flex-wrap gap-3">
                <div className="min-w-[140px] flex-1 rounded-[18px] bg-[color:var(--v4-ink)] p-4 text-white">
                  <div className="text-[12px] text-white/80">{HOME_TODAY.examLabel}</div>
                  <div className="font-v4-display text-[34px] font-extrabold">{HOME_TODAY.examValue}</div>
                </div>
                <div className="min-w-[140px] flex-1 rounded-[18px] bg-[color:var(--v4-peach)] p-4">
                  <div className="text-[12px]">{HOME_TODAY.pocketLabel}</div>
                  <div className="mt-1 font-v4-display text-[20px] font-extrabold">
                    {HOME_TODAY.pocketValue}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2.5 rounded-[18px] border border-[color:var(--v4-sage-line)] bg-white p-4">
                <div className="flex justify-between text-[13px] font-semibold">
                  <span>{HOME_TODAY.today}</span>
                  <span className="text-[color:var(--v4-green)]">{HOME_TODAY.minutes}</span>
                </div>
                {HOME_TODAY.tasks.map((task, index) => (
                  <div key={task} className="flex items-center gap-2.5 text-[14px]">
                    <span
                      className={
                        index === 0
                          ? "h-[26px] w-[26px] shrink-0 rounded-lg bg-[color:var(--v4-green)]"
                          : index === 1
                            ? "h-[26px] w-[26px] shrink-0 rounded-lg bg-[color:var(--v4-peach)]"
                            : "h-[26px] w-[26px] shrink-0 rounded-lg border-2 border-[color:var(--v4-sage-line)]"
                      }
                    />
                    {task}
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5">
                {HOME_TODAY.days.map((day, index) => (
                  <span
                    key={`${day}-${index}`}
                    className={
                      index < 3
                        ? "flex-1 rounded-[10px] bg-[color:var(--v4-green)] py-2 text-center text-[12px] text-white"
                        : index === 3
                          ? "flex-1 rounded-[10px] border-2 border-[color:var(--v4-orange)] py-2 text-center text-[12px]"
                          : "flex-1 rounded-[10px] bg-[color:var(--v4-sage)] py-2 text-center text-[12px]"
                    }
                  >
                    {day}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)]">
        <div className={`${pad} flex flex-wrap items-center gap-12 py-[100px]`}>
          <div className="flex min-w-[min(100%,360px)] flex-1 flex-col gap-[18px]">
            <h2 className={`${display} text-[clamp(34px,3.6vw,48px)] leading-[1.05]`}>
              {HOME_EXAMS.titleBefore}{" "}
              <span className={`${accent} block`}>{HOME_EXAMS.titleAccent}</span>
            </h2>
            <p className={`${copy} max-w-[420px]`}>{HOME_EXAMS.sub}</p>
          </div>
          <div className="flex min-w-[min(100%,560px)] flex-[2] flex-wrap gap-5">
            {HOME_EXAMS.cards.map((card) => {
              const plans = card.code === "PMQ" ? PMQ_PRICING_HREF : PFQ_PRICING_HREF;
              const startClass = `font-semibold text-[color:var(--v4-ink)] no-underline ${focus}`;
              return (
                <article
                  key={card.code}
                  className="flex min-w-[min(100%,260px)] flex-1 flex-col gap-3 rounded-[28px] border-[1.5px] border-[color:var(--v4-ink)] bg-white p-8"
                >
                  <span
                    className={
                      card.tone === "orange"
                        ? "self-start rounded-[10px] bg-[color:var(--v4-orange)] px-3 py-1.5 text-[14px] font-bold text-white"
                        : "self-start rounded-[10px] bg-[color:var(--v4-green)] px-3 py-1.5 text-[14px] font-bold text-white"
                    }
                  >
                    {card.code}
                  </span>
                  <h3 className="m-0 font-v4-display text-[28px] font-extrabold tracking-[-0.02em]">
                    {card.title}
                  </h3>
                  <p className="m-0 text-[16px] leading-[1.55] text-[color:var(--v4-site-copy)]">
                    {card.body}
                  </p>
                  <p className="mt-2 flex flex-wrap gap-4 font-semibold">
                    {card.code === "PMQ" ? (
                      <PmqStartLink
                        isSignedIn={isSignedIn}
                        from="home"
                        showArrow={false}
                        analyticsLocation="home_v4_exam"
                        analyticsVariant={HOME_EXAMS.start}
                        className={startClass}
                      >
                        {HOME_EXAMS.start} →
                      </PmqStartLink>
                    ) : (
                      <PfqStartLink
                        isSignedIn={isSignedIn}
                        from="home"
                        showArrow={false}
                        analyticsLocation="home_v4_exam"
                        analyticsVariant={HOME_EXAMS.start}
                        className={startClass}
                      >
                        {HOME_EXAMS.start} →
                      </PfqStartLink>
                    )}
                    <Link href={plans} className={`text-[color:var(--v4-site-copy)] underline ${focus}`}>
                      {HOME_EXAMS.plans}
                    </Link>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="sly-chat"
        className={`${pad} flex flex-wrap items-center gap-14 py-[110px]`}
      >
        <div className="relative min-h-[340px] min-w-[min(100%,400px)] flex-1">
          <div aria-hidden className="absolute left-5 top-2.5 h-[300px] w-[300px] rounded-full bg-[color:var(--v4-green)]" />
          <V4InkStar className="absolute right-[30px] top-0 w-11" />
          <div className="relative z-10 ml-0 mt-8 max-w-[440px] sm:ml-[40px]">
            {isSignedIn && signedInSly ? (
              <div className="flex flex-col gap-4 rounded-[28px] border-[1.5px] border-[color:var(--v4-sage-line)] bg-[#FAFAF7] p-6 shadow-[0_18px_36px_rgb(30_23_19_/_0.1)]">
                <p className="m-0 text-[14px] font-semibold text-[color:var(--v4-ink)]">
                  Sly
                </p>
                <p className="m-0 text-[18px] font-semibold tracking-[-0.02em] text-[color:var(--v4-ink)]">
                  {signedInSly.title}
                </p>
                <p className="m-0 text-[15px] leading-relaxed text-[color:var(--v4-site-copy)]">
                  {signedInSly.body}
                </p>
                <Link
                  href={signedInSly.href}
                  className={`${primaryBtn} self-start !px-5 !py-3 !text-[15px]`}
                >
                  {signedInSly.button}
                </Link>
              </div>
            ) : (
              <SlyTutorWindow isSignedIn={false} v4Look />
            )}
          </div>
        </div>
        <div className="flex min-w-[min(100%,400px)] flex-1 flex-col gap-[18px]">
          <span className="self-start rounded-full bg-[color:var(--v4-peach)] px-3.5 py-1.5 text-[14px] font-bold">
            {HOME_SLY.badge}
          </span>
          <h2 className={`${display} text-[clamp(34px,3.6vw,48px)] leading-[1.05]`}>
            {HOME_SLY.titleBefore} <span className={accent}>{HOME_SLY.titleAccent}</span>
          </h2>
          <p className={copy}>{HOME_SLY.body}</p>
          {isSignedIn ? (
            <Link
              href={hasSlyAccess ? SLY_DASHBOARD_HREF : PMQ_PRICING_HREF}
              className={`self-start border-b-2 border-[color:var(--v4-ink)] pb-0.5 text-[17px] font-semibold text-[color:var(--v4-ink)] no-underline ${focus}`}
            >
              {hasSlyAccess ? "Open Sly" : "See plans"}
            </Link>
          ) : (
            <Link
              href={v4SiteLinks.sly}
              className={`self-start border-b-2 border-[color:var(--v4-ink)] pb-0.5 text-[17px] font-semibold text-[color:var(--v4-ink)] no-underline ${focus}`}
            >
              {HOME_SLY.link}
            </Link>
          )}
        </div>
      </section>

      <V4HomeFaq proPrice={formatGbp(PMQ_PRO_PRICE_CENTS)} />

      <section className="px-[clamp(20px,5vw,80px)] pb-24">
        <div className="relative mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-8 overflow-hidden rounded-[40px] bg-[color:var(--v4-orange)] px-[clamp(24px,5vw,72px)] py-[72px] text-white">
          <div aria-hidden className="absolute -bottom-20 -right-[60px] h-[280px] w-[280px] rounded-full bg-[color:var(--v4-peach)]" />
          <h2 className={`${display} relative max-w-[620px] text-[clamp(34px,4vw,56px)] tracking-[-0.04em] text-white`}>
            {HOME_MOCK_BAND.title}
          </h2>
          <FreeMockExamLink
            className={`v4-site-tap relative inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-ink)] px-[30px] py-5 text-[18px] font-semibold text-white no-underline ${focus}`}
            href="/free-mock-exam/apm-pmq"
            label={HOME_MOCK_BAND.cta}
            location="home_band"
          />
        </div>
      </section>
    </div>
  );
}

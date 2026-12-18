import Link from "next/link";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";
import { v4SiteLinks } from "@/components/v4-site/links";
import { slyDemoCard } from "@/lib/v4/sly-demo-card";

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2";

function SlyFox({ className = "" }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="Line drawing of Sly the fox"
      viewBox="0 0 120 110"
      className={className}
      fill="var(--v4-ground)"
      stroke="var(--v4-ink)"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M14 10 L40 40 L80 40 L106 10 L100 60 L60 100 L20 60 Z" />
      <path d="M42 62 q 4 -6 8 0 M 70 62 q 4 -6 8 0" fill="none" />
      <path d="M56 82 h 8 l -4 5 z" fill="var(--v4-ink)" stroke="none" />
    </svg>
  );
}

export function V4Sly() {
  const card = slyDemoCard();

  return (
    <V4SiteFrame>
      <section
        className={`mx-auto flex max-w-[1280px] flex-wrap items-center gap-14 pb-[88px] pt-10 ${pad}`}
      >
        <div className="flex min-w-[min(100%,440px)] flex-1 basis-[440px] flex-col gap-[22px]">
          <span className="w-fit rounded-full bg-[color:var(--v4-peach)] px-3.5 py-2 text-[14px] font-bold text-[color:var(--v4-ink)]">
            AI coach · Part of AI Pro
          </span>
          <h1 className="m-0 font-v4-display text-[clamp(44px,5.2vw,70px)] font-extrabold leading-none tracking-[-0.04em]">
            Meet Sly.{" "}
            <span className="text-[color:var(--v4-orange)]">Your PMQ coach.</span>
          </h1>
          <p className="m-0 max-w-[520px] text-[19px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            Sly knows the syllabus and knows which topics you find hard. It
            coaches you with real questions from the course, not made-up ones,
            and explains why you got something wrong.
          </p>
          <div className="flex flex-wrap gap-3.5">
            <Link
              href="/#sly"
              className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-action)] px-7 py-[18px] text-[17px] font-semibold text-white no-underline ${focusRing}`}
            >
              Ask 3 questions free
            </Link>
            <Link
              href={v4SiteLinks.pricing}
              className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] border-2 border-[color:var(--v4-ink)] bg-white px-[26px] py-4 text-[17px] font-semibold text-[color:var(--v4-ink)] no-underline ${focusRing}`}
            >
              See AI Pro
            </Link>
          </div>
        </div>

        <div id="chat" className="relative min-h-[500px] min-w-[min(100%,440px)] flex-1 basis-[440px]">
          <div
            aria-hidden
            className="v4-site-bob absolute right-0 top-0 size-[220px] rounded-full bg-[color:var(--v4-green)] sm:size-[360px]"
          />
          <div
            aria-hidden
            className="v4-site-jiggle absolute bottom-0 left-0 size-[120px] rounded-[28px] bg-[color:var(--v4-peach)] sm:size-[170px] sm:rounded-[34px]"
          />
          <SlyFox className="absolute right-4 top-0 w-[88px] sm:right-[30px] sm:top-[-10px] sm:w-[110px]" />
          <div className="relative mx-auto mt-[72px] flex max-w-[440px] flex-col gap-3 rounded-[26px] border-[1.5px] border-[color:var(--v4-ink)] bg-white p-[22px] shadow-[0_24px_48px_rgb(30_23_19/0.16)] sm:ml-[30px]">
            <div className="max-w-[300px] self-end rounded-[18px_18px_4px_18px] bg-[color:var(--v4-ink)] px-4 py-3 text-[15px] text-white">
              Show me one from the course.
            </div>
            <div className="rounded-[18px_18px_18px_4px] bg-[color:var(--v4-sage)] px-4 py-3.5 text-[15px] leading-[1.5] text-[color:var(--v4-ink)]">
              <b>Sly:</b>{" "}
              {card
                ? `Here is a real question from LO ${card.loNumber}.`
                : "Here is a real question from the course."}
            </div>
            {card ? (
              <div className="rounded-2xl border-[1.5px] border-[color:var(--v4-sage-line)] px-4 py-3.5 text-[14px] leading-[1.5]">
                <div className="mb-1.5 text-[12px] font-semibold text-[color:var(--v4-green)]">
                  QUESTION CARD · LO {card.loNumber}
                </div>
                <p className="m-0">{card.prompt}</p>
                <ul className="m-0 mt-2.5 flex list-none flex-col gap-1.5 p-0">
                  {card.options.map((option) => (
                    <li key={option.key} className="flex gap-2">
                      <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg border-[1.5px] border-[color:var(--v4-sage-line)] px-2 text-[13px] font-semibold">
                        {option.key}
                      </span>
                      <span>{option.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Link
              href="/#sly"
              className={`flex items-center gap-2 rounded-[14px] border-[1.5px] border-[color:var(--v4-ink)] py-1.5 pl-3.5 pr-1.5 no-underline ${focusRing}`}
            >
              <span className="flex-1 text-[15px] text-[color:var(--v4-ink-secondary)]">
                Ask Sly anything about the PMQ
              </span>
              <span
                aria-hidden
                className="flex size-10 items-center justify-center rounded-[10px] bg-[color:var(--v4-action)]"
              >
                <svg viewBox="0 0 24 24" className="w-[18px]" fill="none">
                  <path
                    d="M4 12 H 19 M 13 6 L 19 12 L 13 18"
                    stroke="#fff"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-[color:var(--v4-ink)] text-[color:var(--v4-ground)]">
        <div className={`mx-auto max-w-[1280px] py-24 ${pad}`}>
          <h2 className="m-0 mb-10 max-w-[700px] font-v4-display text-[clamp(32px,3.6vw,48px)] font-extrabold leading-[1.05] tracking-[-0.035em]">
            What Sly does that a chatbot doesn&apos;t
          </h2>
          <div className="flex flex-wrap gap-5">
            <article className="flex min-w-[min(100%,280px)] flex-1 basis-[280px] flex-col gap-3 rounded-[28px] bg-[color:var(--v4-peach)] p-8 text-[color:var(--v4-ink)]">
              <span className="font-v4-display text-[40px] font-extrabold">01</span>
              <span className="font-v4-display text-[24px] font-extrabold">
                Fixes your weakest topic
              </span>
              <span className="text-[16px] leading-[1.55]">
                A 10-minute session on the learning outcome you score lowest
                on, ending with a summary of what changed.
              </span>
            </article>
            <article className="flex min-w-[min(100%,280px)] flex-1 basis-[280px] flex-col gap-3 rounded-[28px] bg-[color:var(--v4-green)] p-8">
              <span className="font-v4-display text-[40px] font-extrabold text-[color:var(--v4-peach)]">
                02
              </span>
              <span className="font-v4-display text-[24px] font-extrabold">
                Explains why you were wrong
              </span>
              <span className="text-[16px] leading-[1.55] text-[color:var(--v4-site-link)]">
                Tap &quot;Why was I wrong?&quot; on any miss and Sly walks you
                through it using the course material.
              </span>
            </article>
            <article className="flex min-w-[min(100%,280px)] flex-1 basis-[280px] flex-col gap-3 rounded-[28px] bg-[color:var(--v4-ground)] p-8 text-[color:var(--v4-ink)]">
              <span className="font-v4-display text-[40px] font-extrabold text-[color:var(--v4-orange)]">
                03
              </span>
              <span className="font-v4-display text-[24px] font-extrabold">
                Paces you to exam day
              </span>
              <span className="text-[16px] leading-[1.55] text-[color:var(--v4-ink-secondary)]">
                Sly knows your exam date and plans what to revise and retry
                each day.
              </span>
            </article>
          </div>
        </div>
      </section>

      <section
        className={`mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-8 py-[88px] ${pad}`}
      >
        <h2 className="m-0 max-w-[600px] font-v4-display text-[clamp(30px,3.4vw,44px)] font-extrabold leading-[1.05] tracking-[-0.03em]">
          Sly comes with AI Pro, alongside every question and mock.
        </h2>
        <Link
          href={v4SiteLinks.pricing}
          className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-ink)] px-7 py-[18px] text-[17px] font-semibold text-white no-underline ${focusRing}`}
        >
          See plans
        </Link>
      </section>
    </V4SiteFrame>
  );
}

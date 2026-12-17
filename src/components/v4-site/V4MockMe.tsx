import Link from "next/link";
import { V4ForestSquare, V4InkStar } from "@/components/v4-site/shapes";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";
import { v4SiteLinks } from "@/components/v4-site/links";
import { FREE_MOCK_EXAM_IDS, FREE_MOCK_EXAMS } from "@/lib/free-mock/config";
import type { FreeMockExamId } from "@/lib/free-mock/types";

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-ground)]";

const ORG: Record<FreeMockExamId, string> = {
  "apm-pmq": "APM",
  "apm-pfq": "APM",
  pmp: "PMI",
};

const CARD: Record<FreeMockExamId, string> = {
  "apm-pmq":
    "border-[1.5px] border-[color:var(--v4-ink)] bg-[color:var(--v4-peach)] text-[color:var(--v4-ink)]",
  "apm-pfq": "bg-[color:var(--v4-green)] text-[color:var(--v4-ground)]",
  pmp: "border-[1.5px] border-[color:var(--v4-ink)] bg-white text-[color:var(--v4-ink)]",
};

const EYEBROW: Record<FreeMockExamId, string> = {
  "apm-pmq": "text-[color:var(--v4-ink)]",
  "apm-pfq": "text-[color:var(--v4-peach)]",
  pmp: "text-[color:var(--v4-green)]",
};

const COUNT: Record<FreeMockExamId, string> = {
  "apm-pmq": "text-[color:var(--v4-ink)]",
  "apm-pfq": "text-[color:var(--v4-site-link)]",
  pmp: "text-[color:var(--v4-ink-secondary)]",
};

const BUTTON: Record<FreeMockExamId, string> = {
  "apm-pmq": "bg-[color:var(--v4-ink)] text-white",
  "apm-pfq": "bg-[color:var(--v4-ground)] text-[color:var(--v4-ink)]",
  pmp: "bg-[color:var(--v4-action)] text-white",
};

type V4MockMeProps = {
  backHref: string;
  backLabel: string;
};

export function V4MockMe({ backHref, backLabel }: V4MockMeProps) {
  return (
    <V4SiteFrame>
      <section className={`relative mx-auto max-w-[1280px] pb-10 pt-12 ${pad}`}>
        <V4ForestSquare
          radiusClass="rounded-[34px]"
          className="absolute right-[clamp(40px,8vw,140px)] top-[30px] size-[150px]"
        />
        <V4InkStar
          filled
          className="absolute right-[clamp(20px,4vw,60px)] top-2.5 w-[50px]"
        />
        <div className="relative flex max-w-[760px] flex-col gap-4">
          <Link
            href={backHref}
            className={`w-fit text-[15px] font-semibold text-[color:var(--v4-ink)] no-underline hover:text-[color:var(--v4-action)] ${focusRing}`}
          >
            <span aria-hidden>← </span>
            {backLabel}
          </Link>
          <h1 className="m-0 leading-none">
            <span className="font-v4-display text-[clamp(44px,5.4vw,72px)] font-extrabold tracking-[-0.04em]">
              Mock{" "}
            </span>
            <span className="font-v4-wordmark text-[clamp(50px,6vw,82px)] font-semibold italic tracking-[-0.03em] text-[color:var(--v4-orange)]">
              Me.
            </span>
          </h1>
          <p className="m-0 text-[19px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            A short mock exam to see where you stand. Get your score and find
            out which topics to revise. No sign-up. No payment.
          </p>
        </div>
      </section>

      <section
        className={`mx-auto grid max-w-[1280px] grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-5 pb-12 ${pad}`}
      >
        {FREE_MOCK_EXAM_IDS.map((examId) => {
          const exam = FREE_MOCK_EXAMS[examId];
          return (
            <Link
              key={examId}
              href={exam.path}
              className={`flex min-h-[240px] flex-col gap-3 rounded-[28px] p-8 no-underline ${CARD[examId]} ${focusRing}`}
            >
              <span className={`text-[14px] font-bold tracking-[0.06em] ${EYEBROW[examId]}`}>
                {ORG[examId]}
              </span>
              <span className="font-v4-display text-[40px] font-extrabold tracking-[-0.03em]">
                {exam.mark}
              </span>
              <span className={`text-[16px] ${COUNT[examId]}`}>
                {exam.questionCount} questions
              </span>
              <span
                className={`mt-auto w-fit rounded-xl px-5 py-[13px] text-[16px] font-semibold ${BUTTON[examId]}`}
              >
                Start mock
              </span>
            </Link>
          );
        })}
      </section>

      <p className={`mx-auto max-w-[1280px] pb-24 text-[17px] ${pad}`}>
        Looking for a full course?{" "}
        <Link
          href={v4SiteLinks.courses}
          className={`font-semibold text-[color:var(--v4-ink)] underline-offset-2 hover:text-[color:var(--v4-action)] hover:underline ${focusRing}`}
        >
          Browse courses
        </Link>
      </p>
    </V4SiteFrame>
  );
}

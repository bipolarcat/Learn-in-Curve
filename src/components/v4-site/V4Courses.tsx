import Link from "next/link";
import { PmqStartLink } from "@/components/PmqStartLink";
import { PfqStartLink } from "@/components/pfq/PfqStartLink";
import { V4PeachCircle } from "@/components/v4-site/shapes";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";
import { v4SiteLinks } from "@/components/v4-site/links";
import { PMQ_SLUG } from "@/lib/pmq/constants";
import { PFQ_SLUG } from "@/lib/pfq/constants";
import type { Course } from "@/types/database";

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2";

type V4CoursesProps = {
  courses: Course[];
  isSignedIn: boolean;
};

export function V4Courses({ courses, isSignedIn }: V4CoursesProps) {
  const pmq = courses.find((course) => course.slug === PMQ_SLUG);
  const pfq = courses.find((course) => course.slug === PFQ_SLUG);

  return (
    <V4SiteFrame>
      <section className={`relative mx-auto max-w-[1280px] pb-10 pt-12 ${pad}`}>
        <V4PeachCircle className="pointer-events-none absolute right-0 top-6 size-20 lg:right-[clamp(20px,5vw,80px)] lg:top-2.5 lg:size-[200px]" />
        <div className="relative z-10 flex max-w-[720px] flex-col gap-4 pr-28 lg:pr-0">
          <span className="text-[13px] font-bold tracking-[0.14em] text-[color:var(--v4-green)]">
            COURSES
          </span>
          <h1 className="m-0 leading-none">
            <span className="font-v4-display text-[clamp(42px,5vw,68px)] font-extrabold tracking-[-0.04em]">
              Pick your{" "}
            </span>
            <span className="font-v4-wordmark text-[clamp(48px,5.6vw,76px)] font-semibold italic tracking-[-0.03em] text-[color:var(--v4-orange)]">
              course.
            </span>
          </h1>
          <p className="m-0 text-[18px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            PFQ or PMQ. Wherever you are on the curve. Both are free to start.
          </p>
        </div>
      </section>

      <section className={`mx-auto flex max-w-[1280px] flex-wrap gap-6 pb-24 ${pad}`}>
        {pmq ? (
          <article className="relative flex min-w-[min(100%,400px)] flex-1 basis-[400px] flex-col gap-4 overflow-hidden rounded-[32px] border-[1.5px] border-[color:var(--v4-ink)] bg-[color:var(--v4-peach)] p-9 text-[color:var(--v4-ink)]">
            <div
              aria-hidden
              className="absolute -bottom-10 -right-10 size-[180px] rotate-12 rounded-[40px] bg-[color:var(--v4-orange)] opacity-50"
            />
            <span className="relative w-fit rounded-[10px] bg-[color:var(--v4-ink)] px-3 py-1.5 text-[14px] font-bold text-white">
              APM PMQ
            </span>
            <h2 className="relative m-0 font-v4-display text-[36px] font-extrabold tracking-[-0.03em]">
              {pmq.name}
            </h2>
            <p className="relative m-0 text-[17px] leading-[1.6]">{pmq.description}</p>
            <div className="relative mt-2 flex flex-wrap gap-3">
              <PmqStartLink
                isSignedIn={isSignedIn}
                showArrow={false}
                from="courses"
                analyticsLocation="courses-catalog"
                analyticsVariant="Start free course"
                className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-ink)] px-6 py-[15px] text-[16px] font-semibold text-white no-underline ${focusRing}`}
              >
                Start free course
              </PmqStartLink>
              <Link
                href={v4SiteLinks.pmq}
                className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] border-2 border-[color:var(--v4-ink)] bg-white px-5 py-[13px] text-[16px] font-semibold text-[color:var(--v4-ink)] no-underline ${focusRing}`}
              >
                View plans
              </Link>
            </div>
          </article>
        ) : null}

        {pfq ? (
          <article className="relative flex min-w-[min(100%,400px)] flex-1 basis-[400px] flex-col gap-4 overflow-hidden rounded-[32px] bg-[color:var(--v4-green)] p-9 text-[color:var(--v4-ground)]">
            <div
              aria-hidden
              className="absolute -bottom-[50px] -right-[50px] size-[190px] rounded-full bg-[color:var(--v4-forest)]"
            />
            <span className="relative w-fit rounded-[10px] bg-[color:var(--v4-peach)] px-3 py-1.5 text-[14px] font-bold text-[color:var(--v4-ink)]">
              APM PFQ
            </span>
            <h2 className="relative m-0 font-v4-display text-[36px] font-extrabold tracking-[-0.03em]">
              {pfq.name}
            </h2>
            <p className="relative m-0 text-[17px] leading-[1.6] text-[color:var(--v4-site-link)]">
              {pfq.description}
            </p>
            <div className="relative mt-2 flex flex-wrap gap-3">
              <PfqStartLink
                isSignedIn={isSignedIn}
                showArrow={false}
                from="courses"
                analyticsLocation="courses-catalog"
                analyticsVariant="Start free course"
                className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-ground)] px-6 py-[15px] text-[16px] font-semibold text-[color:var(--v4-ink)] no-underline ${focusRing}`}
              >
                Start free course
              </PfqStartLink>
              <Link
                href={v4SiteLinks.pfq}
                className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] border-2 border-[color:var(--v4-ground)] px-5 py-[13px] text-[16px] font-semibold text-[color:var(--v4-ground)] no-underline ${focusRing}`}
              >
                View plans
              </Link>
            </div>
          </article>
        ) : null}
      </section>
    </V4SiteFrame>
  );
}

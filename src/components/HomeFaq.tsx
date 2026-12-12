"use client";

import Link from "next/link";
import { FaqAccordion } from "@/components/FaqAccordion";

const HOME_FAQS = [
  {
    question: "Is it free to start?",
    answer: (
      <p>
        Yes. The PMQ course content and progress tracking are free.{" "}
        <Link
          href="/courses/pmq-in-5-days/pricing"
          className="font-semibold text-orange underline-offset-2 hover:underline"
        >
          Pro is £20 one-off
        </Link>{" "}
        if you want more practice, mocks and Insights. AI Pro adds Sly.
      </p>
    ),
  },
  {
    question: "What is the APM PMQ pass mark?",
    answer: (
      <p>
        The real APM PMQ is scored out of 160 with a pass mark of 55% (88
        marks). Our free mock shows your percentage against a 60% guide so you
        can see where you stand.
      </p>
    ),
  },
  {
    question: "Is this official APM material?",
    answer: (
      <p>
        No. Learn in Curve is not affiliated with or endorsed by APM. Our
        revision material is original and aimed at their published syllabus -
        not official examining-body content.
      </p>
    ),
  },
  {
    question: "What if I need a refund?",
    answer: (
      <p>
        One-off course upgrades follow the refund terms in our{" "}
        <Link
          href="/terms"
          className="font-semibold text-orange underline-offset-2 hover:underline"
        >
          Terms
        </Link>
        . Contact us from the site if something went wrong with a purchase.
      </p>
    ),
  },
] as const;

/** Compact home FAQ - trust answers without sending people hunting. */
export function HomeFaq() {
  return (
    <section className="wrap py-10 sm:py-12" aria-label="Frequently asked questions">
      <div className="mx-auto max-w-[40rem]">
        <FaqAccordion
          items={[...HOME_FAQS]}
          headingId="home-faq-heading"
          title="Questions, answered"
          subtitle="Price, pass mark, and what this is (and is not)."
          defaultOpenIndex={0}
          idPrefix="home-faq"
        />
        <p className="mt-5 text-center font-body text-[13px] text-ink/50">
          More detail on{" "}
          <Link
            href="/courses/pmq-in-5-days/pricing"
            className="font-semibold text-orange underline-offset-2 hover:underline"
          >
            pricing
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

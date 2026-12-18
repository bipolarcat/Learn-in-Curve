"use client";

import { useState } from "react";
import Link from "next/link";
import { HOME_FAQ, homeFaqItems } from "@/lib/v4-site/home-copy";
import { PMQ_PRICING_HREF } from "@/lib/pmq/pro-intent";

const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2";

export function V4HomeFaq({ proPrice }: { proPrice: string }) {
  const items = homeFaqItems(proPrice);
  const [open, setOpen] = useState(0);

  return (
    <section className="mx-auto box-border w-full max-w-[1280px] px-[clamp(20px,5vw,80px)] pb-[110px]">
      <h2 className="m-0 mb-2 font-v4-display text-[clamp(30px,3vw,40px)] font-extrabold tracking-[-0.03em]">
        {HOME_FAQ.title}
      </h2>
      <p className="m-0 mb-7 text-[17px] text-[color:var(--v4-site-copy)]">
        {HOME_FAQ.sub}
      </p>
      <div className="flex flex-col border-t-[1.5px] border-[color:var(--v4-ink)]">
        {items.map((item, index) => {
          const isOpen = open === index;
          const linkAt =
            item.linkLabel && item.href
              ? item.answer.indexOf(item.linkLabel)
              : -1;
          return (
            <div
              key={item.question}
              className="border-b-[1.5px] border-[color:var(--v4-ink)]"
            >
              <button
                type="button"
                className={`flex min-h-11 w-full items-center justify-between gap-4 bg-transparent py-6 text-left font-v4-display text-[22px] font-extrabold text-[color:var(--v4-ink)] ${focus}`}
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? -1 : index)}
              >
                {item.question}
                <span className="text-[28px] font-semibold" aria-hidden>
                  {isOpen ? "\u2212" : "+"}
                </span>
              </button>
              {isOpen ? (
                <p className="m-0 mb-6 max-w-[760px] text-[17px] leading-[1.6] text-[color:var(--v4-site-copy)]">
                  {linkAt >= 0 && item.linkLabel && item.href ? (
                    <>
                      {item.answer.slice(0, linkAt)}
                      <Link
                        href={item.href}
                        className={`font-semibold text-[color:var(--v4-ink)] underline underline-offset-2 ${focus}`}
                      >
                        {item.linkLabel}
                      </Link>
                      {item.answer.slice(linkAt + item.linkLabel.length)}
                    </>
                  ) : (
                    item.answer
                  )}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className="mt-5">
        <Link
          href={PMQ_PRICING_HREF}
          className={`font-semibold text-[color:var(--v4-ink)] ${focus}`}
        >
          {HOME_FAQ.more}
        </Link>
      </p>
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { productActionPrimary } from "@/components/ui/semantic";
import { buildTitle } from "@/lib/seo/title";
import { pmqLoHref } from "@/lib/pmq/constants";
import { PostConfirmInboxPreview } from "./PostConfirmInboxPreview";

export const metadata: Metadata = {
  title: buildTitle("Preview: post-confirm"),
  robots: { index: false, follow: false },
};

/**
 * Item 2 preview.
 *
 * Flow in plain English:
 * 1. Sign up → “check your inbox” card (A).
 * 2. Open the email link (that is the verify step).
 * 3. We send them straight into Lesson 1.
 * 4. Top of Lesson 1 shows strip B (“Start Lesson 1…”).
 * There is no separate Verify button on our site.
 */
export default function PostConfirmPreviewPage() {
  const lesson1 = pmqLoHref(1);

  return (
    <main className="wrap py-8 sm:py-12">
      <div className="mx-auto flex max-w-[42rem] flex-col gap-10">
        <header>
          <p className="text-[12px] font-medium tracking-tight text-olive">
            Preview · item 2
          </p>
          <h1 className="mt-1.5 font-display text-[1.35rem] font-bold tracking-[-0.03em] text-ink">
            After they confirm email
          </h1>
          <p className="mt-2 max-w-[44ch] text-[14px] leading-relaxed text-ink/65">
            They click the link in the email. We open Lesson 1. The green strip
            below is the top of that page. Not a new screen.
          </p>
          <p className="mt-2 text-[13px] text-ink/50">
            <Link
              href="/lab/activation"
              className="underline decoration-ink/25 underline-offset-2"
            >
              All previews
            </Link>
          </p>
        </header>

        <section aria-labelledby="preview-inbox">
          <h2
            id="preview-inbox"
            className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink/45"
          >
            1 · Still waiting for the email
          </h2>
          <div className="mt-3 rounded-xl border border-black/[0.08] bg-paper px-4 py-5 sm:px-6">
            <PostConfirmInboxPreview nextPath={lesson1} />
          </div>
        </section>

        <section aria-labelledby="preview-welcome">
          <h2
            id="preview-welcome"
            className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink/45"
          >
            2 · Top of Lesson 1 (after the email link)
          </h2>

          <div className="mt-3 overflow-hidden rounded-xl border border-black/[0.08] bg-paper shadow-[0_1px_2px_rgb(var(--ink-rgb)_/_0.04)]">
            <div className="border-b border-teal/20 bg-[color-mix(in_srgb,var(--teal)_10%,rgb(var(--paper-rgb)))] px-4 py-3.5 sm:px-5">
              <p className="text-[12px] font-medium tracking-tight text-teal">
                You&apos;re in
              </p>
              <h3 className="mt-1 font-display text-[1.05rem] font-bold tracking-[-0.02em] text-ink">
                Start Lesson 1 (about 5 min)
              </h3>
              <p className="mt-1 max-w-[40ch] text-[13px] leading-snug text-ink/65">
                Life cycles, principles and the shape of the PMQ. Scroll to
                begin, or jump into Orient.
              </p>
              <a
                href={lesson1}
                className={`${productActionPrimary} mt-3 w-full sm:w-auto`}
              >
                Start Lesson 1
              </a>
            </div>
            <div className="px-4 py-6 sm:px-5">
              <p className="text-[12px] font-medium text-ink/40">
                Normal Lesson 1 content continues under here
              </p>
              <div className="mt-3 h-24 rounded-lg border border-dashed border-ink/15 bg-sand/30" />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

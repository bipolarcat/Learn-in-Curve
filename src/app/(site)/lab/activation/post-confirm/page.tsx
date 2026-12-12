import type { Metadata } from "next";
import Link from "next/link";
import { buildTitle } from "@/lib/seo/title";
import { pmqLoHref } from "@/lib/pmq/constants";
import { PostConfirmInboxPreview } from "./PostConfirmInboxPreview";

export const metadata: Metadata = {
  title: buildTitle("Preview: post-confirm"),
  robots: { index: false, follow: false },
};

/**
 * Design preview for activation item 2.
 * A) Check-inbox card (pre-link). B) Lesson 1 welcome header after confirm.
 * Not wired to production redirects yet.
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
            Post email-confirm
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink/60">
            Approve the Lesson 1 welcome strip. Redirect logic ships only after
            you say yes.{" "}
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
            A · Check your inbox (unchanged chrome)
          </h2>
          <div className="mt-3 rounded-xl border border-ink/10 bg-paper px-4 py-5 sm:px-6">
            <PostConfirmInboxPreview nextPath={lesson1} />
          </div>
        </section>

        <section aria-labelledby="preview-welcome">
          <h2
            id="preview-welcome"
            className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink/45"
          >
            B · After confirm · Lesson 1 welcome
          </h2>
          <p className="mt-1.5 text-[13px] text-ink/55">
            Proposed strip above the existing LO chrome. Tap targets are full
            width and 44px+.
          </p>

          <div className="mt-3 overflow-hidden rounded-xl border border-ink/10 bg-paper shadow-[0_1px_2px_rgb(var(--ink-rgb)_/_0.04)]">
            <div className="border-b border-teal/25 bg-[color-mix(in_srgb,var(--teal)_12%,rgb(var(--paper-rgb)))] px-4 py-3.5 sm:px-5">
              <p className="text-[12px] font-medium tracking-tight text-teal">
                You&apos;re in
              </p>
              <h3 className="mt-1 font-display text-[1.05rem] font-bold tracking-[-0.02em] text-ink">
                Start Lesson 1 (about 5 min)
              </h3>
              <p className="mt-1 max-w-[40ch] text-[13px] leading-snug text-ink/65">
                Life cycles, principles and the shape of the PMQ. Scroll to
                begin — or jump straight into Orient.
              </p>
              <a
                href={lesson1}
                className="btn btn-primary mt-3 inline-flex min-h-11 w-full items-center justify-center !rounded-xl !text-[13px] sm:w-auto sm:!px-5"
              >
                Start Lesson 1
              </a>
            </div>
            <div className="px-4 py-6 sm:px-5">
              <p className="text-[12px] font-medium text-ink/40">
                Existing LO 1 content sits below (not mocked here)
              </p>
              <div className="mt-3 h-24 rounded-lg border border-dashed border-ink/15 bg-sand/30" />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";

const STARTERS = [
  "Quiz me on one topic",
  "What's the difference between a risk and an issue?",
  "What does the PMQ exam cover?",
] as const;

/** Item 5: Sly greets first. No em dashes. */
export default function SlyStartersPreviewPage() {
  const [sent, setSent] = useState<string | null>(null);

  return (
    <main className="wrap py-8 sm:py-12">
      <div className="mx-auto max-w-[26rem]">
        <p className="text-[12px] font-medium tracking-tight text-olive">
          Preview · item 5
        </p>
        <h1 className="mt-1.5 font-display text-[1.25rem] font-bold tracking-[-0.03em] text-ink">
          Sly speaks first
        </h1>
        <p className="mt-2 text-[14px] text-ink/65">
          Open tutor → Sly talks first → three taps that send a message.
        </p>
        <p className="mt-2 text-[13px] text-ink/50">
          <Link
            href="/lab/activation"
            className="underline decoration-ink/25 underline-offset-2"
          >
            All previews
          </Link>
        </p>

        <div className="mt-6 overflow-hidden rounded-2xl border border-black/[0.08] bg-paper shadow-[0_8px_30px_rgb(var(--ink-rgb)_/_0.08)]">
          <div className="border-b border-black/[0.08] px-4 py-3">
            <p className="text-[13px] font-semibold text-ink">Sly</p>
            <p className="text-[11px] text-ink/45">Guest · 3 free messages</p>
          </div>

          <div className="space-y-3 px-4 py-4">
            <div className="max-w-[90%] rounded-2xl rounded-tl-md bg-sand px-3.5 py-2.5 text-[14px] leading-snug text-ink">
              Hi. I&apos;m Sly. Ask me anything about the APM PMQ, or tap a
              starter below.
            </div>

            <div className="flex flex-col gap-2" role="list">
              {STARTERS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  role="listitem"
                  onClick={() => setSent(prompt)}
                  className="min-h-11 rounded-xl border border-black/[0.08] bg-paper px-3.5 text-left text-[13px] font-medium text-ink hover:bg-sand/50 active:scale-[0.99]"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {sent ? (
              <div className="ml-auto max-w-[90%] rounded-2xl rounded-tr-md bg-action px-3.5 py-2.5 text-[14px] leading-snug text-paper">
                {sent}
              </div>
            ) : null}
          </div>

          <div className="border-t border-black/[0.08] px-3 py-2.5">
            <div className="flex min-h-11 items-center rounded-xl border border-black/[0.08] bg-sand/40 px-3 text-[13px] text-ink/40">
              Message Sly…
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

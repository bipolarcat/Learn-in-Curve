"use client";

import Link from "next/link";
import { useState } from "react";
import { productActionPrimary } from "@/components/ui/semantic";

/** Item 6: score first; email unlocks topic breakdown. Flat CTA. No em dashes. */
export default function MockScoreFirstPreviewPage() {
  const [email, setEmail] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [marketing, setMarketing] = useState(false);

  return (
    <main className="wrap py-8 sm:py-12">
      <div className="mx-auto max-w-[26rem]">
        <p className="text-[12px] font-medium tracking-tight text-olive">
          Preview · item 6
        </p>
        <h1 className="mt-1.5 font-display text-[1.25rem] font-bold tracking-[-0.03em] text-ink">
          Score before email
        </h1>
        <p className="mt-2 text-[14px] text-ink/65">
          They see the % straight away. Email only unlocks the topic list.
          Marketing stays a separate unticked box.
        </p>
        <p className="mt-2 text-[13px] text-ink/50">
          <Link
            href="/lab/activation"
            className="underline decoration-ink/25 underline-offset-2"
          >
            All previews
          </Link>
        </p>

        <div className="mt-6 rounded-2xl border border-black/[0.08] bg-paper px-4 py-5 shadow-[0_8px_30px_rgb(var(--ink-rgb)_/_0.06)]">
          <p className="text-[12px] font-medium tracking-tight text-olive">
            Mock complete
          </p>
          <p className="mt-2 font-display text-[2.5rem] font-bold leading-none tracking-[-0.04em] text-ink">
            62%
          </p>
          <p className="mt-2 text-[14px] text-ink/65">
            25 of 40 correct. Pass mark for the real exam is 60%.
          </p>

          {!unlocked ? (
            <div className="mt-5 border-t border-black/[0.08] pt-4">
              <p className="text-[13px] font-semibold text-ink">
                See which topics to revise
              </p>
              <p className="mt-1 text-[12px] leading-snug text-ink/55">
                Email unlocks your per-topic breakdown. This is not marketing
                consent.
              </p>
              <label className="mt-3 block">
                <span className="sr-only">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                  className="min-h-11 w-full rounded-xl border border-black/[0.08] bg-paper px-3 text-[16px] text-ink"
                />
              </label>
              <label className="mt-3 flex items-start gap-2.5 text-[12px] leading-snug text-ink/60">
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0"
                />
                Also send me tips and updates from Learn in Curve
              </label>
              <button
                type="button"
                className={`${productActionPrimary} mt-3 w-full`}
                onClick={() => setUnlocked(true)}
              >
                Show my topic breakdown
              </button>
            </div>
          ) : (
            <ul
              className="mt-5 space-y-2 border-t border-black/[0.08] pt-4"
              role="list"
            >
              {[
                ["Life cycles", "4/5"],
                ["Risk management", "2/5"],
                ["Governance", "3/5"],
              ].map(([lo, score]) => (
                <li
                  key={lo}
                  className="flex min-h-11 items-center justify-between rounded-lg border border-black/[0.08] px-3 text-[13px]"
                >
                  <span>{lo}</span>
                  <span className="tabular-nums font-medium">{score}</span>
                </li>
              ))}
              <li className="pt-1 text-[11px] text-ink/45">
                Marketing: {marketing ? "yes" : "no (default)"}
              </li>
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}

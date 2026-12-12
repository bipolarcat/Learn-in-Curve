import type { Metadata } from "next";
import Link from "next/link";
import { buildTitle } from "@/lib/seo/title";

export const metadata: Metadata = {
  title: buildTitle("Activation previews"),
  description: "Internal previews for the activation sprint. Not indexed.",
  robots: { index: false, follow: false },
};

const PREVIEWS = [
  {
    href: "/lab/activation/post-confirm",
    title: "2 · Post email-confirm → Lesson 1",
    blurb:
      "Welcome header on Lesson 1, plus the check-inbox card. Approve before we wire the redirect.",
  },
  {
    href: "/lab/activation/home-cta",
    title: "3 · Mobile home: free mock primary",
    blurb:
      "First viewport at phone width — one primary CTA to the free PMQ mock.",
  },
  {
    href: "/lab/activation/library-cta",
    title: "4 · Library topic CTA + related",
    blurb: "Topic mock CTA, sticky mobile bar, related topics block.",
  },
  {
    href: "/lab/activation/sly-starters",
    title: "5 · Sly speaks first",
    blurb: "Greeting + three tappable starter prompts on open.",
  },
  {
    href: "/lab/activation/mock-score-first",
    title: "6 · Free mock: score before email",
    blurb: "Overall score shown immediately; email gates the per-LO breakdown.",
  },
] as const;

/**
 * Activation sprint design gate — look here before product code for items 2–6.
 */
export default function ActivationLabIndexPage() {
  return (
    <main className="wrap py-10 sm:py-14">
      <div className="mx-auto max-w-[40rem]">
        <p className="text-[12px] font-medium tracking-tight text-olive">
          Lab · not indexed
        </p>
        <h1 className="mt-2 font-display text-[clamp(1.5rem,3.4vw,2rem)] font-bold tracking-[-0.03em] text-ink">
          Activation previews
        </h1>
        <p className="mt-2 max-w-[42ch] text-[14px] leading-relaxed text-ink/65">
          Approve the look here. Product routes stay unchanged until you say
          ship. Hard-refresh on your phone at the LAN URL.
        </p>

        <ul className="mt-8 grid gap-3" role="list">
          {PREVIEWS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="block rounded-xl border border-ink/10 bg-paper px-4 py-3.5 transition-[border-color,background-color] hover:border-ink/20 hover:bg-sand/40"
              >
                <span className="block font-body text-[14px] font-semibold text-ink">
                  {item.title}
                </span>
                <span className="mt-1 block text-[13px] leading-snug text-ink/60">
                  {item.blurb}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-8 text-[12px] text-ink/45">
          <Link href="/lab" className="underline underline-offset-2">
            ← Lab home
          </Link>
        </p>
      </div>
    </main>
  );
}

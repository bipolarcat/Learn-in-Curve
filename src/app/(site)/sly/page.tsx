import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { buildTitle } from "@/lib/seo/title";
import { ogImages, twitterImages } from "@/lib/seo/og";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://www.learnincurve.com";

const SLY_SOLO_PRICE = "£15";
const AI_PRO_PRICE = "£30";
const AI_PRO_UPGRADE_PRICE = "£10";

type PreviewState = "guest" | "starter" | "pro" | "ai_pro" | "sly_solo";

export const metadata: Metadata = {
  title: buildTitle("Sly: AI tutor"),
  description:
    "Standalone Sly preview page: choose Sly Solo or AI Pro Bundle, with state-aware messaging.",
  alternates: { canonical: `${SITE_URL}/sly` },
  openGraph: {
    title: buildTitle("Sly: AI tutor"),
    description:
      "Standalone Sly preview page: choose Sly Solo or AI Pro Bundle, with state-aware messaging.",
    url: `${SITE_URL}/sly`,
    type: "website",
    ...ogImages(SITE_URL),
  },
  twitter: {
    ...twitterImages(SITE_URL),
    title: buildTitle("Sly: AI tutor"),
    description:
      "Standalone Sly preview page: choose Sly Solo or AI Pro Bundle, with state-aware messaging.",
  },
};

function normalizePreviewState(
  value: string | string[] | undefined,
  fallback: PreviewState,
): PreviewState {
  const parsed = Array.isArray(value) ? value[0] : value;
  if (
    parsed === "guest" ||
    parsed === "starter" ||
    parsed === "pro" ||
    parsed === "ai_pro" ||
    parsed === "sly_solo"
  ) {
    return parsed;
  }
  return fallback;
}

function stateLabel(state: PreviewState): string {
  if (state === "ai_pro") return "Signed in · AI Pro";
  if (state === "sly_solo") return "Signed in · Sly Solo";
  if (state === "pro") return "Signed in · Pro";
  if (state === "starter") return "Signed in · No entitlement";
  return "Guest";
}

export default async function SlyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const fallbackState: PreviewState = user ? "starter" : "guest";
  const state = normalizePreviewState(params.preview, fallbackState);

  return (
    <main className="bg-cream px-4 py-10 text-ink sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <section className="rounded-3xl border-2 border-ink bg-paper px-5 py-6 shadow-[6px_6px_0_var(--shadow-ink)] sm:px-8 sm:py-9">
          <p className="text-xs font-semibold uppercase tracking-[0.11em] text-teal">
            /sly preview — visual skeleton
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold leading-tight tracking-[-0.02em] sm:text-5xl">
            Meet Sly, your exam-focused AI tutor
          </h1>
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-ink/80 sm:text-base">
            Try a short teaser, then choose Sly Solo or AI Pro Bundle to keep
            going. This first pass is layout-focused and uses deterministic
            preview states.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-ink/20 bg-cream px-3 py-1 text-xs font-medium text-ink/70">
              Current state: {stateLabel(state)}
            </span>
            {state === "guest" ? (
              <button
                type="button"
                className="rounded-xl bg-orange px-4 py-2 text-sm font-semibold text-paper shadow-sm"
              >
                Try free teaser
              </button>
            ) : (
              <button
                type="button"
                className="rounded-xl bg-teal px-4 py-2 text-sm font-semibold text-paper shadow-sm"
              >
                Start chatting with Sly
              </button>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-ink/15 bg-paper/75 px-4 py-4 sm:px-5">
          <p className="text-xs font-semibold uppercase tracking-[0.09em] text-ink/60">
            Preview toggles
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["guest", "starter", "pro", "ai_pro", "sly_solo"] as const).map(
              (preview) => (
                <Link
                  key={preview}
                  href={`/sly?preview=${preview}`}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${
                    state === preview
                      ? "border-teal bg-teal text-paper"
                      : "border-ink/20 bg-paper text-ink/80 hover:border-teal/50"
                  }`}
                >
                  {preview}
                </Link>
              ),
            )}
          </div>
          <p className="mt-3 text-xs text-ink/55">
            These toggles are for visual review only; entitlement wiring comes
            in the next implementation slice.
          </p>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border-2 border-ink bg-paper p-5 shadow-[4px_4px_0_var(--shadow-ink)]">
            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-teal">
              Sly Solo
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold">{SLY_SOLO_PRICE}</h2>
            <p className="text-sm text-ink/65">One-off · no subscription</p>
            <ul className="mt-4 space-y-2 text-sm text-ink/80">
              <li>• Chat with Sly for PMQ + PFQ prep</li>
              <li>• Includes fair-usage starting credit</li>
              <li>• Top up anytime as needed</li>
            </ul>
            <button
              type="button"
              className="mt-5 w-full rounded-xl border border-ink bg-cream px-4 py-2.5 text-sm font-semibold text-ink"
            >
              Get Sly Solo
            </button>
          </article>

          <article className="rounded-2xl border-2 border-ink bg-paper p-5 shadow-[4px_4px_0_var(--shadow-ink)]">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.09em] text-teal">
                AI Pro Bundle
              </p>
              {state === "pro" ? (
                <span className="rounded-full border border-gold/40 bg-gold/20 px-2 py-0.5 text-[11px] font-semibold text-ink/80">
                  Recommended for Pro members
                </span>
              ) : null}
            </div>
            <h2 className="mt-1 font-display text-3xl font-bold">
              {state === "pro" ? AI_PRO_UPGRADE_PRICE : AI_PRO_PRICE}
            </h2>
            <p className="text-sm text-ink/65">
              {state === "pro"
                ? "Upgrade from Pro to AI Pro"
                : "One-off · no subscription"}
            </p>
            <ul className="mt-4 space-y-2 text-sm text-ink/80">
              <li>• Everything in Sly Solo</li>
              <li>• Paid PMQ + PFQ course access</li>
              <li>• AI course report included</li>
            </ul>
            <button
              type="button"
              className="mt-5 w-full rounded-xl bg-orange px-4 py-2.5 text-sm font-semibold text-paper"
            >
              {state === "pro" ? "Upgrade to AI Pro" : "Get AI Pro Bundle"}
            </button>
          </article>
        </section>

        {state === "guest" || state === "starter" || state === "pro" ? (
          <section className="rounded-2xl border border-ink/20 bg-paper p-5">
            <h3 className="font-display text-2xl font-semibold">
              Paywall and state behavior preview
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/75">
              {state === "guest"
                ? "Guest users can try a capped teaser, then choose Solo or Bundle to continue."
                : state === "starter"
                  ? "Signed-in users without entitlement choose between Solo and Bundle."
                  : "Pro users are steered to the £10 AI Pro upgrade, with Solo still available as a secondary path."}
            </p>
          </section>
        ) : (
          <section className="rounded-2xl border border-teal/30 bg-teal/10 p-5">
            <h3 className="font-display text-2xl font-semibold">
              Entitled user placeholder
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/75">
              This state intentionally suppresses hard paywall content and
              prioritizes immediate usage actions. Next slices will wire real
              entitlement + usage meter/top-up states.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}

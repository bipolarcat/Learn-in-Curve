"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JoinWaitlistButton } from "@/components/pmq/JoinWaitlistButton";
import { PmqAiProCheckoutButton } from "@/components/pmq/PmqAiProCheckoutButton";
import { PmqProCheckoutButton } from "@/components/pmq/PmqProCheckoutButton";
import { PfqCheckoutButton } from "@/components/pfq/PfqCheckoutButton";
import { V4InkStar, V4PeachCircle, V4SquiggleUnderline } from "@/components/v4-site/shapes";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";
import { Spinner } from "@/components/ui/spinner";
import { v4SiteLinks } from "@/components/v4-site/links";
import { advertisedFeatureLine } from "@/lib/v4/site-copy";
import { PFQ_AI_PRO_NOTIFY_KEY } from "@/lib/notify/lists";
import { formatGbp, PMQ_SLUG } from "@/lib/pmq/constants";
import {
  PMQ_AI_PRO_UPGRADE_PRICE_CENTS,
  PMQ_PLANS,
  PMQ_PRICING_HREF,
  type PmqPlan,
} from "@/lib/pmq/plans";
import {
  PFQ_LEARN_HREF,
  PFQ_PREVIEW_HREF,
  PFQ_PRICING_HREF,
} from "@/lib/pfq/constants";
import { PFQ_PLANS, type PfqPlan } from "@/lib/pfq/plans";
import { withSoftNavFrom } from "@/lib/soft-nav-back";

type CourseId = "pmq" | "pfq";

type PlanCardModel = {
  id: string;
  name: string;
  status: "free" | "buyable" | "waitlist";
  priceCents: number | null;
  priceNote: string;
  badge?: string;
  features: { value?: string; label: string; icon: string }[];
  inheritsFrom?: string;
  ctaLabel: string;
};

type V4PlansProps = {
  course: CourseId;
  isSignedIn: boolean;
  ownsPro: boolean;
  ownsAiPro: boolean;
  resumeProCheckout: boolean;
  resumeAiProCheckout: boolean;
  /** From the free-mock config, so the band does not retype a count. */
  mockQuestionCount: number;
};

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-ground)]";

function planTitle(id: string, name: string): string {
  if (id === "pro") return "Pro Bundle";
  if (id === "ai_pro") return "AI Pro Bundle";
  return name;
}

function toModel(plan: PmqPlan | PfqPlan): PlanCardModel {
  return {
    id: plan.id,
    name: plan.name,
    status: plan.status,
    priceCents: plan.priceCents,
    priceNote: plan.priceNote,
    badge: plan.badge,
    features: plan.features,
    inheritsFrom: plan.inheritsFrom,
    ctaLabel: plan.ctaLabel,
  };
}

function Tick({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`mt-0.5 size-5 shrink-0 ${className}`} fill="none">
      <path
        d="M4 13 L10 18 L20 6"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ExamChip({
  href,
  label,
  on,
}: {
  href: string;
  label: string;
  on: boolean;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      onClick={() => {
        sessionStorage.setItem("v4-pricing-scroll", String(window.scrollY));
      }}
      aria-current={on ? "page" : undefined}
      className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] px-4 py-2 text-[14px] font-semibold no-underline ${focusRing} ${
        on
          ? "border-[color:var(--v4-ink)] bg-[color:var(--v4-ink)] text-white"
          : "border-[color:var(--v4-sage-line)] bg-white text-[color:var(--v4-ink)]"
      }`}
    >
      {label}
    </Link>
  );
}

function StartFreeButton({
  course,
  isSignedIn,
  label,
}: {
  course: CourseId;
  isSignedIn: boolean;
  label: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const guestHref =
    course === "pmq"
      ? withSoftNavFrom(`/courses/${PMQ_SLUG}/preview`, "pricing")
      : withSoftNavFrom(PFQ_PREVIEW_HREF, "pricing");
  const signedInHref = course === "pmq" ? "/dashboard" : PFQ_LEARN_HREF;

  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      aria-label={pending ? "Opening course" : label}
      className={`v4-site-tap mt-auto inline-flex min-h-11 w-full items-center justify-center rounded-[14px] border-2 border-[color:var(--v4-ink)] bg-transparent px-4 py-3.5 text-center text-[16px] font-semibold text-[color:var(--v4-ink)] disabled:opacity-90 ${focusRing}`}
      onClick={() => {
        startTransition(() => {
          router.push(isSignedIn ? signedInHref : guestHref);
        });
      }}
    >
      {pending ? (
        <Spinner variant="ellipsis" size={14} className="text-current" aria-hidden />
      ) : (
        label
      )}
    </button>
  );
}

function PlanCta({
  course,
  plan,
  isSignedIn,
  ownsPro,
  ownsAiPro,
  resumeProCheckout,
  resumeAiProCheckout,
}: {
  course: CourseId;
  plan: PlanCardModel;
  isSignedIn: boolean;
  ownsPro: boolean;
  ownsAiPro: boolean;
  resumeProCheckout: boolean;
  resumeAiProCheckout: boolean;
}) {
  const inkCta = `v4-site-tap inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-[color:var(--v4-ink)] px-4 py-4 text-center text-[16px] font-semibold text-white disabled:opacity-90 ${focusRing}`;
  const peachCta = `v4-site-tap inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-[color:var(--v4-peach)] px-4 py-4 text-center text-[16px] font-semibold text-[color:var(--v4-ink)] disabled:opacity-90 ${focusRing}`;
  const ownedClass = `inline-flex min-h-11 w-full items-center justify-center rounded-[14px] border-2 border-[color:var(--v4-ink)] px-4 py-3.5 text-center text-[16px] font-semibold`;

  if (plan.status === "free") {
    return (
      <StartFreeButton course={course} isSignedIn={isSignedIn} label={plan.ctaLabel} />
    );
  }

  if (plan.status === "waitlist") {
    return (
      <JoinWaitlistButton
        className={peachCta}
        label={plan.ctaLabel}
        notifyKey={course === "pfq" ? PFQ_AI_PRO_NOTIFY_KEY : undefined}
        subjectLabel={course === "pfq" ? "PFQ AI Pro Bundle" : undefined}
        courseCopy={course === "pfq" ? "the PFQ AI Pro Bundle" : undefined}
      />
    );
  }

  if (course === "pfq") {
    if (ownsPro) {
      return (
        <span className={ownedClass} aria-label="You already own the Pro Bundle">
          Owned
        </span>
      );
    }
    return (
      <PfqCheckoutButton
        isSignedIn={isSignedIn}
        autoStart={resumeProCheckout}
        returnPath={PFQ_PRICING_HREF}
        label={plan.ctaLabel}
        className={inkCta}
      />
    );
  }

  if (plan.id === "pro") {
    if (ownsPro) {
      return (
        <span className={ownedClass} aria-label="You already own the Pro Bundle">
          Owned
        </span>
      );
    }
    return (
      <PmqProCheckoutButton
        returnPath={PMQ_PRICING_HREF}
        className={inkCta}
        label={plan.ctaLabel}
        isSignedIn={isSignedIn}
        autoStart={resumeProCheckout}
      />
    );
  }

  if (ownsAiPro) {
    return (
      <span className={ownedClass} aria-label="You already own the AI Pro Bundle">
        Owned
      </span>
    );
  }

  const showUpgrade = course === "pmq" && ownsPro && !ownsAiPro;
  return (
    <PmqAiProCheckoutButton
      returnPath={PMQ_PRICING_HREF}
      className={peachCta}
      isSignedIn={isSignedIn}
      isUpgrade={showUpgrade}
      autoStart={resumeAiProCheckout}
    />
  );
}

type PlanCtaProps = {
  isSignedIn: boolean;
  ownsPro: boolean;
  ownsAiPro: boolean;
  resumeProCheckout: boolean;
  resumeAiProCheckout: boolean;
};

function PlanCard({
  course,
  plan,
  plans,
  tone,
  ...cta
}: {
  course: CourseId;
  plan: PlanCardModel;
  plans: PlanCardModel[];
  tone: "paper" | "peach" | "forest";
} & PlanCtaProps) {
  const inherited = plan.inheritsFrom
    ? plans.find((item) => item.id === plan.inheritsFrom)
    : null;
  const showUpgrade =
    course === "pmq" && plan.id === "ai_pro" && cta.ownsPro && !cta.ownsAiPro;
  const price =
    plan.priceCents === null
      ? "Free"
      : formatGbp(
          showUpgrade ? PMQ_AI_PRO_UPGRADE_PRICE_CENTS : plan.priceCents,
        );
  const note = showUpgrade ? "upgrade from Pro · one-off" : plan.priceNote;
  const tick =
    tone === "forest"
      ? "text-[color:var(--v4-peach)]"
      : tone === "peach"
        ? "text-[color:var(--v4-ink)]"
        : "text-[color:var(--v4-green)]";
  const shell =
    tone === "forest"
      ? "bg-[color:var(--v4-green)] text-[color:var(--v4-ground)]"
      : tone === "peach"
        ? "border-[1.5px] border-[color:var(--v4-ink)] bg-[color:var(--v4-peach)] text-[color:var(--v4-ink)]"
        : "border-[1.5px] border-[color:var(--v4-sage-line)] bg-white text-[color:var(--v4-ink)]";
  const noteClass =
    tone === "forest"
      ? "text-[color:var(--v4-site-link)]"
      : "text-[color:var(--v4-ink-secondary)]";
  const plusClass =
    tone === "forest"
      ? "text-[color:var(--v4-peach)]"
      : "text-[color:var(--v4-ink)]";

  return (
    <article
      className={`relative flex min-w-[min(100%,300px)] flex-1 basis-[300px] flex-col gap-[18px] rounded-[28px] p-8 ${shell}`}
    >
      {tone === "peach" && plan.badge ? (
        <span className="absolute -top-4 right-6 rotate-[3deg] rounded-full bg-[color:var(--v4-ink)] px-3.5 py-2 text-[13px] font-bold text-white">
          {plan.badge}
        </span>
      ) : null}
      {plan.status === "waitlist" ? (
        <span className="absolute right-[22px] top-[22px] rounded-full bg-[color:var(--v4-peach)] px-3 py-1.5 text-[13px] font-bold text-[color:var(--v4-ink)]">
          Launching soon
        </span>
      ) : null}
      <h2 className="font-v4-display text-[24px] font-extrabold">
        {planTitle(plan.id, plan.name)}
      </h2>
      <div>
        <span className="font-v4-display text-[48px] font-extrabold leading-none tracking-[-0.03em]">
          {price}
        </span>
        <div className={`mt-1 text-[14px] ${noteClass}`}>{note}</div>
      </div>
      {inherited ? (
        <p className={`m-0 text-[14px] font-semibold ${plusClass}`}>
          Everything in {inherited.name}, plus
        </p>
      ) : null}
      <ul className="m-0 flex list-none flex-col gap-3 p-0 text-[15px] leading-[1.45]">
        {plan.features.map((feature) => (
          <li key={`${feature.icon}-${feature.label}`} className="flex gap-2.5">
            <Tick className={tick} />
            <span>{advertisedFeatureLine(feature)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto">
        <PlanCta course={course} plan={plan} {...cta} />
      </div>
    </article>
  );
}

export type { V4PlansProps };

function FinePrint({ course }: { course: CourseId }) {
  return (
    <p className="m-0 mt-7 max-w-[820px] text-[13px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
      Prices in GBP and include any applicable tax. Question and mock-exam
      counts describe what a plan unlocks across the whole course.
      {course === "pmq" ? (
        <>
          {" "}
          Pro holders upgrade to AI Pro for the difference shown on the card,
          not a second full Pro charge.
        </>
      ) : null}{" "}
      Read the{" "}
      <Link href="/terms" className="underline underline-offset-2 hover:text-[color:var(--v4-ink)]">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="underline underline-offset-2 hover:text-[color:var(--v4-ink)]">
        Privacy Policy
      </Link>
      .
    </p>
  );
}

export function V4Plans(props: V4PlansProps) {
  const plans = (props.course === "pmq" ? PMQ_PLANS : PFQ_PLANS).map(toModel);
  const mockHref = props.course === "pmq" ? v4SiteLinks.pmqMock : v4SiteLinks.pfqMock;
  const mockName = props.course === "pmq" ? "PMQ" : "PFQ";

  useEffect(() => {
    const raw = sessionStorage.getItem("v4-pricing-scroll");
    if (raw == null) return;
    sessionStorage.removeItem("v4-pricing-scroll");
    const y = Number(raw);
    if (!Number.isFinite(y)) return;
    const restore = () => window.scrollTo(0, y);
    restore();
    const frame = window.requestAnimationFrame(restore);
    const timers = [80, 200, 450, 900, 1400].map((ms) => window.setTimeout(restore, ms));
    return () => {
      window.cancelAnimationFrame(frame);
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [props.course]);

  return (
    <V4SiteFrame>
      <section className={`relative mx-auto max-w-[1280px] pb-10 pt-12 ${pad}`}>
        <V4PeachCircle className="pointer-events-none absolute right-0 top-8 size-20 lg:right-[clamp(20px,5vw,80px)] lg:top-5 lg:size-[200px]" />
        <V4InkStar motion={false} className="pointer-events-none absolute right-[230px] top-[30px] hidden w-[46px] lg:block" />
        <div className="relative z-10 flex max-w-[720px] flex-col gap-[18px] pr-28 lg:pr-0">
          <div className="flex flex-wrap gap-2">
            <ExamChip
              href={v4SiteLinks.pmq}
              label="PMQ in 5 Days"
              on={props.course === "pmq"}
            />
            <ExamChip
              href={v4SiteLinks.pfq}
              label="PFQ in 2 Days"
              on={props.course === "pfq"}
            />
          </div>
          <h1 className="m-0 font-v4-display text-[clamp(42px,5vw,68px)] font-extrabold leading-none tracking-[-0.04em]">
            Start free.{" "}
            <span className="relative whitespace-nowrap text-[color:var(--v4-orange)]">
              Upgrade
              <V4SquiggleUnderline className="pointer-events-none absolute -bottom-2.5 left-0 h-[18px] w-full" />
            </span>{" "}
            only if you love it.
          </h1>
          <p className="m-0 text-[18px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            One-off payments. No subscription.
          </p>
        </div>
      </section>

      <section className={`mx-auto max-w-[1280px] pb-20 pt-6 ${pad}`}>
        <div className="flex flex-wrap items-stretch gap-5">
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              course={props.course}
              plan={plan}
              plans={plans}
              tone={plan.id === "pro" ? "peach" : plan.id === "ai_pro" ? "forest" : "paper"}
              isSignedIn={props.isSignedIn}
              ownsPro={props.ownsPro}
              ownsAiPro={props.ownsAiPro}
              resumeProCheckout={props.resumeProCheckout}
              resumeAiProCheckout={props.resumeAiProCheckout}
            />
          ))}
        </div>
        <FinePrint course={props.course} />
      </section>

      <section className="border-t border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)]">
        <div className={`mx-auto flex max-w-[1280px] flex-wrap gap-10 py-20 ${pad}`}>
          <div className="min-w-[min(100%,320px)] flex-1">
            <h2 className="m-0 font-v4-display text-[clamp(30px,3vw,42px)] font-extrabold leading-[1.05] tracking-[-0.03em]">
              Not sure yet? Take the free mock first.
            </h2>
          </div>
          <div className="flex min-w-[min(100%,320px)] flex-1 flex-col items-start gap-4">
            <p className="m-0 text-[17px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
              {props.mockQuestionCount} questions in the real {mockName} styles. You
              see your score by learning outcome, so you know what to revise.
            </p>
            <Link
              href={mockHref}
              className={`v4-site-tap inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-action)] px-6 py-4 text-[16px] font-semibold text-white no-underline ${focusRing}`}
            >
              Try the free {mockName} mock
            </Link>
          </div>
        </div>
      </section>
    </V4SiteFrame>
  );
}

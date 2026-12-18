import Link from "next/link";
import { AuthDeskPanel } from "@/components/AuthDeskPanel";
import { AuthForm } from "@/components/AuthForm";
import { v4SiteLinks } from "@/components/v4-site/links";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-ground)]";

type V4AuthSplitProps = {
  mode: "sign-in" | "sign-up";
  nextPath: string;
  proIntent?: boolean;
  initialError?: string | null;
};

function ForestPanel() {
  return (
    <div className="relative flex min-h-[480px] min-w-[min(100%,480px)] flex-1 basis-[480px] items-center justify-center overflow-hidden bg-[color:var(--v4-green)] p-12">
      <div
        aria-hidden
        className="v4-site-bob absolute -right-20 -top-20 size-[280px] rounded-full bg-[color:var(--v4-peach)] sm:size-[360px]"
      />
      <div
        aria-hidden
        className="absolute -bottom-10 -left-10 size-[180px] -rotate-[10deg] rounded-[36px] bg-[color:var(--v4-forest)] sm:size-[220px] sm:rounded-[44px]"
      />
      <svg
        aria-hidden
        viewBox="0 0 400 300"
        className="absolute left-[8%] top-[12%] w-[70%]"
        fill="none"
        stroke="var(--v4-ground)"
        strokeWidth="3"
        strokeLinecap="round"
      >
        <path
          d="M10 280 C 120 270, 170 220, 210 150 S 320 40, 390 20"
          strokeDasharray="2 10"
        />
      </svg>
      <div className="relative flex max-w-[360px] flex-col gap-3 rounded-[26px] border-[1.5px] border-[color:var(--v4-ink)] bg-white p-7 text-[color:var(--v4-ink)] shadow-[0_30px_60px_rgb(0_0_0/0.25)]">
        <span className="text-[13px] font-semibold text-[color:var(--v4-green)]">
          Today · About 20 minutes
        </span>
        <span className="font-v4-display text-[24px] font-extrabold leading-[1.15]">
          Pick up where you left off, on any device.
        </span>
        <div className="flex gap-1.5" aria-hidden>
          <span className="h-2 flex-1 rounded-full bg-[color:var(--v4-green)]" />
          <span className="h-2 flex-1 rounded-full bg-[color:var(--v4-green)]" />
          <span className="h-2 flex-1 rounded-full bg-[color:var(--v4-peach)]" />
          <span className="h-2 flex-1 rounded-full bg-[color:var(--v4-sage)]" />
          <span className="h-2 flex-1 rounded-full bg-[color:var(--v4-sage)]" />
        </div>
      </div>
    </div>
  );
}

/**
 * Split sign-in (LIC-260). The form is the existing email-code AuthForm.
 * A checkout return keeps AuthDeskPanel so the payment warning stays.
 */
export function V4AuthSplit({
  mode,
  nextPath,
  proIntent = false,
  initialError = null,
}: V4AuthSplitProps) {
  return (
    <div
      data-v4-site
      data-v4-auth
      className="flex min-h-[100dvh] flex-wrap bg-[color:var(--v4-ground)] font-v4-body text-[color:var(--v4-ink)]"
    >
      <div className="flex min-w-[min(100%,480px)] flex-1 basis-[480px] flex-col px-[clamp(20px,5vw,80px)] py-7">
        <Link
          href={v4SiteLinks.home}
          className={`w-fit font-v4-wordmark text-[26px] font-semibold tracking-[-0.02em] text-[color:var(--v4-ink)] no-underline ${focusRing}`}
        >
          Learn in Curve
        </Link>
        <div className="my-auto w-full max-w-[420px] py-12">
          {proIntent ? (
            <AuthDeskPanel
              mode={mode}
              nextPath={nextPath}
              proIntent
              initialError={initialError}
            />
          ) : (
            <AuthForm
              mode={mode}
              variant="saas"
              appearance="v4"
              nextPath={nextPath}
              initialError={initialError}
            />
          )}
        </div>
      </div>
      <ForestPanel />
    </div>
  );
}

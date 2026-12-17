import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/admin";
import { productActionPrimary, productSurface } from "@/components/ui/semantic";
import { buildTitle } from "@/lib/seo/title";
import { turnOffStudyRemindersByToken } from "@/lib/v4/study-reminder-actions";

export const metadata = {
  title: buildTitle("Study reminders"),
  robots: { index: false, follow: false },
};

type OffPageProps = {
  searchParams: Promise<{ token?: string; error?: string }>;
};

/**
 * Confirm page for study reminders and exam countdown emails.
 * No sign-in. Opening this link only looks up the token. Mail scanners
 * follow links, so nothing is written until the learner presses Turn off.
 */
export default async function StudyReminderOffPage({
  searchParams,
}: OffPageProps) {
  const { token, error: errorFlag } = await searchParams;
  const cleaned = token?.trim() ?? "";

  if (cleaned.length < 20) {
    return (
      <Shell>
        <h1 className="mb-3 font-display text-2xl font-semibold text-ink">
          Link isn&apos;t valid
        </h1>
        <p className="font-body text-[15px] text-ink/80">
          This link is missing its token. Open it from the email instead of
          copying part of it.
        </p>
      </Shell>
    );
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("study_reminder_prefs")
    .select("enabled")
    .eq("unsubscribe_token", cleaned)
    .maybeSingle();

  if (error || !data) {
    return (
      <Shell>
        <h1 className="mb-3 font-display text-2xl font-semibold text-ink">
          Link isn&apos;t valid
        </h1>
        <p className="font-body text-[15px] text-ink/80">
          This link doesn&apos;t match a reminder setting. It may have been
          typed wrong.
        </p>
      </Shell>
    );
  }

  if (!data.enabled) {
    return <OffState />;
  }

  return (
    <Shell>
      <p className="mb-1 font-body text-[13px] font-bold tracking-[0.02em] text-ink">
        Learn in <span className="text-orange">Curve</span>
      </p>
      <h1 className="mb-3 font-display text-2xl font-semibold text-ink">
        Turn off study reminders
      </h1>
      <p className="font-body text-[15px] leading-relaxed text-ink/80">
        Daily notes and exam countdown emails will stop. You can turn them
        back on in You any time.
      </p>
      {errorFlag === "1" ? (
        <p className="mt-3 font-body text-[15px] text-ink/80" role="alert">
          Something went wrong. Try again in a minute.
        </p>
      ) : null}
      <form action={turnOffStudyRemindersByToken.bind(null, cleaned)}>
        <button
          type="submit"
          className={`${productActionPrimary} mt-5 w-full`}
        >
          Turn off
        </button>
      </form>
    </Shell>
  );
}

function OffState() {
  return (
    <Shell>
      <p className="mb-1 font-body text-[13px] font-bold tracking-[0.02em] text-ink">
        Learn in <span className="text-orange">Curve</span>
      </p>
      <h1 className="mb-3 font-display text-2xl font-semibold text-ink">
        Study reminders are off
      </h1>
      <p className="font-body text-[15px] leading-relaxed text-ink/80">
        Daily notes and exam countdown emails will stop. The switch in You
        shows Off. You can turn them back on there any time.
      </p>
      <Link href="/dashboard/you" className={`${productActionPrimary} mt-5`}>
        Open You
      </Link>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-5 py-8 sm:px-6">
      <div className={`${productSurface} w-full max-w-[440px] p-5 sm:p-8`}>
        {children}
      </div>
    </main>
  );
}

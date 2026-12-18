import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { getUserProfile } from "@/lib/profile";
import { getDisplayFirstName } from "@/lib/user-display";
import {
  getAiTutorPriceCents,
  getCourseCompletion,
  getSlyEntitlement,
} from "@/lib/pmq/queries";
import { canAccessSlyFromFeature } from "@/lib/pmq/tiers";
import { PMQ_COURSE_ID, PMQ_SLUG } from "@/lib/pmq/constants";
import { SLY_SOLO_PRICE_CENTS } from "@/lib/tutor/constants";
import { getUserCourses } from "@/lib/courses";
import { AiTutorUpgradeCta } from "@/components/pmq/AiTutorUpgradeCta";
import { V4Placeholder } from "@/components/v4/V4Placeholder";
import { V4SlyTabTutor } from "@/components/v4/V4SlyTabTutor";
import { weakestSessionHref } from "@/lib/sly/session-analytics";
import { v4BtnPrimary } from "@/lib/v4/ui";

/**
 * v4 Sly tab (LIC-218). Until Phase 4: today's tutor panel for AI Pro / Sly
 * Solo, and today's unlock CTA for everyone else. No new Sly UI.
 */
export default async function V4SlyPage() {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");

  const [shell, profile, slyEntitlement, completion, courses] =
    await Promise.all([
      loadV4ShellData(supabase, user),
      getUserProfile(supabase, user),
      getSlyEntitlement(supabase, user.id, PMQ_COURSE_ID),
      getCourseCompletion(supabase, user.id, PMQ_COURSE_ID),
      getUserCourses(user.id, supabase),
    ]);

  const pmqCourse = courses.find((c) => c.slug === PMQ_SLUG);
  const aiProPriceCents = pmqCourse
    ? getAiTutorPriceCents(pmqCourse)
    : SLY_SOLO_PRICE_CENTS;

  const unlocked = canAccessSlyFromFeature(slyEntitlement?.feature);
  const courseComplete = (completion?.percent ?? 0) >= 100;
  const returnPath = "/dashboard/sly";

  if (unlocked) {
    return (
      <div className="relative min-h-[70vh] md:px-4 md:py-8">
        <div className="hidden md:block md:px-2">
          {flags.v4Sly ? (
            <Link
              href={weakestSessionHref("sly")}
              className={`${v4BtnPrimary} mb-4`}
              data-sly-start=""
            >
              Start with Sly
            </Link>
          ) : null}
          <V4Placeholder
            title="Sly"
            body="Same tutor as today, plus a 10 minute session on your weakest topic when Sly coaching is on."
          />
        </div>
        <V4SlyTabTutor
          priceCents={SLY_SOLO_PRICE_CENTS}
          courseId={PMQ_COURSE_ID}
          returnPath={returnPath}
          courseComplete={courseComplete}
          userFirstName={getDisplayFirstName({
            profileFirstName: profile.first_name,
            user,
          })}
          userAvatarId={profile.avatar_id}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <V4Placeholder
        title="Sly"
        body="Unlock Sly to get exam coaching inside your course. Pricing is on the live checkout; nothing is hard-coded here."
      />
      <div className="mt-6">
        <AiTutorUpgradeCta
          priceCents={aiProPriceCents}
          returnPath={returnPath}
          variant="full"
        />
      </div>
      {shell.activeSlug && shell.activeSlug !== PMQ_SLUG ? (
        <p className="mt-4 text-sm text-[color:var(--v4-ink-secondary)]">
          Sly is available on PMQ in 5 Days for AI Pro.
        </p>
      ) : null}
    </div>
  );
}

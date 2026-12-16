import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { getUserProfile } from "@/lib/profile";
import { getPmqTier, getSlyEntitlement } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { canAccessSlyFromFeature } from "@/lib/pmq/tiers";
import { getPmqPlan } from "@/lib/pmq/plans";
import { getPfqPlan } from "@/lib/pfq/plans";
import { PMQ_COURSE_ID, PMQ_SLUG } from "@/lib/pmq/constants";
import { PFQ_PRICING_HREF, PFQ_SLUG } from "@/lib/pfq/constants";
import { PMQ_PRICING_HREF } from "@/lib/pmq/pro-intent";
import { JoinWaitlistButton } from "@/components/pmq/JoinWaitlistButton";
import { PFQ_AI_PRO_NOTIFY_KEY } from "@/lib/notify/lists";
import { SendFeedbackButton } from "@/components/SendFeedbackButton";
import { SignOutButton } from "@/components/SignOutButton";
import { AddToHomeSection } from "@/components/v4/pwa/AddToHomeSection";
import { ThemeChoiceRow } from "@/components/v4/you/ThemeChoiceRow";
import { StudySettings } from "@/components/v4/you/StudySettings";
import { loadStudySettings } from "@/lib/v4/study-settings";
import { parseThemeChoice } from "@/lib/theme-routes";
import { ExamDatePicker } from "@/components/v4/dashboard/ExamDatePicker";
import { StudyReminderControls } from "@/components/v4/you/StudyReminderControls";
import { readStudyReminderSettings } from "@/lib/v4/study-reminder-prefs";
import { AvatarImage } from "@/components/AvatarImage";
import {
  v4BtnPrimary,
  v4BtnSecondary,
  v4Card,
  v4Interactive,
  v4Muted,
  v4Page,
} from "@/lib/v4/ui";

const rowLink = `flex min-h-11 items-center justify-between border-b border-[color:var(--v4-sage-line)] py-2 text-sm font-medium text-[color:var(--v4-ink)] last:border-b-0 ${v4Interactive} rounded-none hover:bg-transparent`;

export default async function V4YouPage() {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");

  const [shell, profile, pmqTier, pfqTier, slyEntitlement, study] =
    await Promise.all([
      loadV4ShellData(supabase, user),
      getUserProfile(supabase, user),
      getPmqTier(supabase, user.id, PMQ_COURSE_ID),
      getPfqTier(supabase, user.id),
      getSlyEntitlement(supabase, user.id, PMQ_COURSE_ID),
      loadStudySettings(supabase, user.id),
    ]);

  const themeCookie = (await cookies()).get("lic_theme")?.value;
  const appearanceInitial =
    themeCookie == null || themeCookie === ""
      ? profile.theme_preference
      : parseThemeChoice(themeCookie);

  const reminders = await readStudyReminderSettings(supabase, user.id);
  const slyOn = canAccessSlyFromFeature(slyEntitlement?.feature);
  const name =
    [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
    "Your profile";
  const providers = (user.identities ?? []).map((i) => i.provider);
  const hasPassword = providers.includes("email");
  const ownsPmq = shell.courses.some((c) => c.slug === PMQ_SLUG);
  const ownsPfq = shell.courses.some((c) => c.slug === PFQ_SLUG);
  const pmqPlanName = getPmqPlan(pmqTier).name.replace(" Bundle", "");
  const pfqPlanName = getPfqPlan(pfqTier).name;

  return (
    <div className={v4Page}>
      <header className="flex items-center gap-3">
        <div className="flex size-16 overflow-hidden rounded-full border border-[color:var(--v4-sage-line)]">
          <AvatarImage avatarId={profile.avatar_id} size={64} />
        </div>
        <div>
          <h1 className="font-[family-name:var(--v4-font-display)] text-2xl font-extrabold">
            {name}
          </h1>
          <p className={v4Muted}>{user.email}</p>
        </div>
      </header>

      <section className={`${v4Card} mt-6`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Study
        </h2>
        <p className={`${v4Muted} mt-1`}>
          Exam date, daily goal and study days for this account
        </p>
        <ExamDatePicker examDate={profile.target_exam_date} compact />
        <StudySettings
          dailyGoalMinutes={study.dailyGoalMinutes}
          studyDays={study.studyDays}
        />
      </section>

      <section className={`${v4Card} mt-4`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Reminders
        </h2>
        <p className={`${v4Muted} mt-1`}>
          A daily note at the time you pick (UK time), plus a countdown 14, 7
          and 1 day before your exam. Turn this off here or from any of those
          emails.
        </p>
        {profile.target_exam_date ? null : (
          <p className={`${v4Muted} mt-2`}>
            Nothing is sent until you set an exam date.
          </p>
        )}
        <StudyReminderControls
          initialEnabled={reminders.enabled}
          initialSendMinute={reminders.sendMinute}
        />
      </section>

      <AddToHomeSection />

      <section className={`${v4Card} mt-4`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Sly
        </h2>
        {slyOn ? (
          <p className={`${v4Muted} mt-2`}>
            Sly is included on AI Pro. Open the Sly tab to continue with your
            tutor.
          </p>
        ) : (
          <p className={`${v4Muted} mt-2`}>
            Sly is the AI tutor for PMQ revision. It is part of AI Pro.
          </p>
        )}
      </section>

      <section className={`${v4Card} mt-4`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Plans and purchases
        </h2>
        <ul className="mt-3">
          {ownsPmq ? (
            <li className={rowLink}>
              <span>PMQ in 5 Days</span>
              <span>{pmqPlanName}</span>
            </li>
          ) : null}
          {ownsPfq ? (
            <li className={rowLink}>
              <span>PFQ in 2 Days</span>
              <span>{pfqPlanName}</span>
            </li>
          ) : null}
        </ul>
        {pmqTier === "starter" ? (
          <Link href={PMQ_PRICING_HREF} className={`${v4BtnPrimary} mt-3`}>
            Upgrade PMQ
          </Link>
        ) : null}
        {pmqTier === "pro" ? (
          <Link href={PMQ_PRICING_HREF} className={`${v4BtnSecondary} mt-3`}>
            Upgrade to AI Pro
          </Link>
        ) : null}
        {ownsPfq && pfqTier === "starter" ? (
          <Link href={PFQ_PRICING_HREF} className={`${v4BtnSecondary} mt-3`}>
            Upgrade PFQ
          </Link>
        ) : null}
        {ownsPfq && pfqTier !== "ai_pro" ? (
          <div className="mt-3">
            <JoinWaitlistButton
              notifyKey={PFQ_AI_PRO_NOTIFY_KEY}
              subjectLabel="PFQ AI Pro"
              courseCopy="PFQ AI Pro"
              label="Join the PFQ AI Pro waitlist"
              className={v4BtnSecondary}
              showLegalNote={false}
            />
          </div>
        ) : null}
      </section>

      <section className={`${v4Card} mt-4`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Appearance
        </h2>
        <p className={`${v4Muted} mt-1 mb-3`}>
          Light, dark, or match your device. Public pages stay light.
        </p>
        <ThemeChoiceRow initial={appearanceInitial} />
      </section>

      <section className={`${v4Card} mt-4`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Account
        </h2>
        <div className="mt-2">
          <Link href="/dashboard/you/edit" className={rowLink}>
            Edit profile
          </Link>
          <p className={`${rowLink} !font-normal`}>
            <span>Email</span>
            <span className={v4Muted}>{user.email}</span>
          </p>
          <p className={`${rowLink} !font-normal`}>
            <span>Sign-in</span>
            <span className={v4Muted}>
              {providers.length ? providers.join(", ") : "email"}
            </span>
          </p>
          {hasPassword ? (
            <Link href="/auth/forgot-password" className={rowLink}>
              Reset password
            </Link>
          ) : null}
        </div>
      </section>

      <section className={`${v4Card} mt-4`}>
        <h2 className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold">
          Learn in Curve
        </h2>
        <div className="mt-2">
          <Link href="/" className={rowLink}>
            Visit learnincurve.com
          </Link>
          <Link href="/library" className={rowLink}>
            The Library
          </Link>
          <Link href="/free-mock-exam/apm-pmq" className={rowLink}>
            Free mocks
          </Link>
          <Link href="/contact" className={rowLink}>
            Help and contact
          </Link>
          <SendFeedbackButton
            source="v4 You tab"
            className={`${rowLink} w-full text-left`}
          />
          <Link href="/terms" className={rowLink}>
            Terms
          </Link>
          <Link href="/privacy" className={rowLink}>
            Privacy
          </Link>
        </div>
        <SignOutButton className={`${v4BtnSecondary} mt-4 w-full`}>
          Sign out
        </SignOutButton>
      </section>
    </div>
  );
}

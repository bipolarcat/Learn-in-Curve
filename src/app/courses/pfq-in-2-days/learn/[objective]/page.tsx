import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requirePfqSignedInOrRedirect } from "@/lib/pfq/require-pro";
import {
  PFQ_COURSE_ID,
  PFQ_LESSONS_ENABLED,
  PFQ_PRICING_HREF,
} from "@/lib/pfq/constants";
import { getPfqLesson } from "@/lib/pfq/content";
import { pfqSectionId } from "@/lib/pfq/section-ids";
import { pfqObjectiveDisplayTitle } from "@/lib/pfq/outcome-titles";
import { PfqObjectiveLessonView } from "@/components/pfq/PfqObjectiveLesson";
import { AiTutorPanel } from "@/components/pmq/AiTutorPanel";
import { SlyPageHelpProvider } from "@/components/sly/SlyPageHelp";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { pfqLessonHref } from "@/lib/pfq/lesson-href";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { getSlyEntitlement } from "@/lib/pmq/queries";
import { canAccessSlyFromFeature } from "@/lib/pmq/tiers";
import { showSlyPageHelp } from "@/lib/sly/page-help";
import { SLY_SOLO_PRICE_CENTS } from "@/lib/tutor/constants";
import { redactPfqInsights } from "@/lib/pfq/redact-insights";
import { getPfqPracticeInventory } from "@/lib/pfq/practice-actions";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import {
  getPfqReachedCountFromProgress,
  getPfqReachedStageIds,
  parsePfqStageParam,
  PFQ_PROGRESS_UNIT_PERCENT,
  type PfqStageSignals,
} from "@/lib/pfq/lesson-stages";

type Props = {
  params: Promise<{ objective: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateStaticParams() {
  return Array.from({ length: 10 }, (_, i) => ({
    objective: String(i + 1),
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { objective } = await params;
  const n = Number(objective);
  const lesson = getPfqLesson(n);
  return {
    title: lesson
      ? `LO${n} - ${pfqObjectiveDisplayTitle(n)}`
      : "PFQ Lesson",
    robots: { index: false, follow: false },
  };
}

export default async function PfqLearnObjectivePage({
  params,
  searchParams,
}: Props) {
  if (!PFQ_LESSONS_ENABLED) {
    redirect(PFQ_PRICING_HREF);
  }

  const { objective: raw } = await params;
  const query = (await searchParams) ?? {};
  const stageRaw = Array.isArray(query.stage) ? query.stage[0] : query.stage;
  const openStageId = parsePfqStageParam(stageRaw);
  const objective = Number(raw);
  const lesson = getPfqLesson(objective);
  if (!lesson || !Number.isInteger(objective)) {
    notFound();
  }

  await requirePfqSignedInOrRedirect(`/courses/pfq-in-2-days/learn/${objective}`);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(PFQ_PRICING_HREF);
  }

  const sectionId = pfqSectionId(objective);
  const { data: progress } = await supabase
    .from("section_progress")
    .select(
      "checklist_state, completed_at, orient_reached_at, learn_reached_at, apply_reached_at, quiz_completed_at",
    )
    .eq("user_id", user.id)
    .eq("section_id", sectionId)
    .maybeSingle();

  const signals = (progress ?? null) as PfqStageSignals | null;
  const checklistState = Array.isArray(progress?.checklist_state)
    ? (progress!.checklist_state as number[])
    : [];
  const completed =
    Boolean(progress?.completed_at) ||
    checklistState.length >= lesson.progress_checkpoint.length;

  const dbReachedStageIds = getPfqReachedStageIds(signals);

  // Course %: sum reached stages across all 10 objectives (optimistic base).
  const sectionIds = Array.from({ length: 10 }, (_, i) => pfqSectionId(i + 1));
  const { data: allProgress } = await supabase
    .from("section_progress")
    .select(
      "section_id, completed_at, orient_reached_at, learn_reached_at, apply_reached_at, quiz_completed_at",
    )
    .eq("user_id", user.id)
    .eq("course_id", PFQ_COURSE_ID)
    .in("section_id", sectionIds);

  let reachedUnits = 0;
  for (const row of allProgress ?? []) {
    reachedUnits += getPfqReachedCountFromProgress(row as PfqStageSignals);
  }
  // Also count rows that lack course_id but match section ids (legacy).
  if ((allProgress ?? []).length === 0) {
    const { data: legacy } = await supabase
      .from("section_progress")
      .select(
        "section_id, completed_at, orient_reached_at, learn_reached_at, apply_reached_at, quiz_completed_at",
      )
      .eq("user_id", user.id)
      .in("section_id", sectionIds);
    for (const row of legacy ?? []) {
      reachedUnits += getPfqReachedCountFromProgress(row as PfqStageSignals);
    }
  }

  const completionPercent = Math.min(
    100,
    reachedUnits * PFQ_PROGRESS_UNIT_PERCENT,
  );

  const [tier, inventory, flags, slyEntitlement] = await Promise.all([
    getPfqTier(supabase, user.id),
    getPfqPracticeInventory({ objective }),
    resolveV4Flags(),
    getSlyEntitlement(supabase, user.id),
  ]);
  const slyPageHelp = showSlyPageHelp({
    v4Sly: flags.v4Sly,
    tier,
    slyEntitled: canAccessSlyFromFeature(slyEntitlement?.feature),
    trial: false,
    inTimedMock: false,
  });

  // Strip paid insights server-side. Passing the full lesson and hiding it in
  // the component would ship the paid course in the RSC payload.
  const { lesson: viewLesson, insightsLocked } = redactPfqInsights(
    lesson,
    tier,
  );

  return (
    <SlyPageHelpProvider
      enabled={slyPageHelp}
      courseKey="pfq"
      courseId={PMQ_COURSE_ID}
      loNumber={objective}
    >
      <div className="min-w-0">
        <PfqObjectiveLessonView
          lesson={viewLesson}
          insightsLocked={insightsLocked}
          checklistState={checklistState}
          completed={completed}
          dbReachedStageIds={dbReachedStageIds}
          completionPercent={completionPercent}
          userTier={tier}
          practiceTotalSets={inventory.ok ? inventory.totalSets : 0}
          isSignedIn={Boolean(user)}
          v4App={flags.v4App}
          openStageId={openStageId}
        />
      </div>
      {slyPageHelp ? (
        <AiTutorPanel
          isUnlocked
          priceCents={SLY_SOLO_PRICE_CENTS}
          courseId={PMQ_COURSE_ID}
          loNumber={objective}
          returnPath={pfqLessonHref(objective)}
        />
      ) : null}
    </SlyPageHelpProvider>
  );
}

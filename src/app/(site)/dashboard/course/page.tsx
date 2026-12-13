import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { getPmqSections, getSectionStageDoneMap, getPmqTier } from "@/lib/pmq/queries";
import { stageDoneFlagsFromProgress } from "@/lib/v4/stage-signals";
import { getPfqTier } from "@/lib/pfq/entitlement";
import {
  PMQ_COURSE_ID,
  PMQ_DAY_LABELS,
  PMQ_DAY_LOS,
  PMQ_LO_TITLES,
} from "@/lib/pmq/constants";
import { PFQ_OBJECTIVES } from "@/lib/pfq/outcomes";
import { pfqObjectiveDisplayTitle } from "@/lib/pfq/outcome-titles";
import { pfqSectionId } from "@/lib/pfq/section-ids";
import { getPmqLoQuizScores, getPfqObjectiveQuizScores } from "@/lib/v4/quiz-scores";
import { loNeedsWork } from "@/lib/v4/sly-plan";
import { PFQ_SLUG } from "@/lib/pfq/constants";
import { V4CourseView, type CourseDay } from "@/components/v4/course/V4CourseView";
import { PmqExamGuideSection } from "@/components/pmq/PmqExamGuideSections";
import { PfqExamGuideSection } from "@/components/pfq/PfqExamGuideSections";
import {
  PmqCommandWordsTable,
  PmqGlobalFurtherReading,
} from "@/components/pmq/PmqOverviewSections";
import { PmqFaqSection } from "@/components/pmq/PmqFaqSection";

export default async function V4CoursePage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  const user = await getCurrentUser();
  if (!user) redirect("/auth/sign-in");

  const params = searchParams ? await searchParams : {};
  const tab = params.tab === "guide" ? "guide" : "plan";

  const supabase = await createClient();
  const shell = await loadV4ShellData(supabase, user);
  const course = shell.activeSlug === PFQ_SLUG ? "pfq" : "pmq";

  if (course === "pfq") {
    const pfqSectionIds = PFQ_OBJECTIVES.map((o) => pfqSectionId(o.objective));
    const [stageDone, scores] = await Promise.all([
      getSectionStageDoneMap(supabase, user.id, { sectionIds: pfqSectionIds }),
      getPfqObjectiveQuizScores(supabase, user.id),
      getPfqTier(supabase, user.id),
    ]);
    const scoreMap = new Map(scores.map((s) => [s.loNumber, s]));
    const empty = stageDoneFlagsFromProgress(null);
    const day1: CourseDay = {
      day: 1,
      label: "Day 1",
      rows: PFQ_OBJECTIVES.filter((o) => o.day === 1).map((o) => ({
        loNumber: o.objective,
        title: pfqObjectiveDisplayTitle(o.objective),
        done: stageDone[pfqSectionId(o.objective)] ?? empty,
        needsWork: scoreMap.get(o.objective)
          ? loNeedsWork(scoreMap.get(o.objective)!)
          : false,
      })),
    };
    const day2: CourseDay = {
      day: 2,
      label: "Day 2",
      rows: PFQ_OBJECTIVES.filter((o) => o.day === 2).map((o) => ({
        loNumber: o.objective,
        title: pfqObjectiveDisplayTitle(o.objective),
        done: stageDone[pfqSectionId(o.objective)] ?? empty,
        needsWork: scoreMap.get(o.objective)
          ? loNeedsWork(scoreMap.get(o.objective)!)
          : false,
      })),
    };
    return (
      <V4CourseView
        course="pfq"
        tab={tab}
        days={[day1, day2]}
        guide={<PfqExamGuideSection />}
      />
    );
  }

  const [sections, stageDone, scores] = await Promise.all([
    getPmqSections(supabase),
    getSectionStageDoneMap(supabase, user.id, { courseId: PMQ_COURSE_ID }),
    getPmqLoQuizScores(supabase, user.id),
    getPmqTier(supabase, user.id),
  ]);
  const scoreMap = new Map(scores.map((s) => [s.loNumber, s]));
  const byId = new Map(sections.map((s) => [s.order_index, s]));
  const empty = stageDoneFlagsFromProgress(null);
  const days: CourseDay[] = [1, 2, 3, 4, 5].map((day) => ({
    day,
    label: PMQ_DAY_LABELS[day] ?? `Day ${day}`,
    rows: (PMQ_DAY_LOS[day] ?? []).map((n) => {
      const section = byId.get(n);
      return {
        loNumber: n,
        title: PMQ_LO_TITLES[n] ?? section?.title ?? "",
        done: section ? stageDone[section.id] ?? empty : empty,
        needsWork: scoreMap.get(n) ? loNeedsWork(scoreMap.get(n)!) : false,
      };
    }),
  }));

  return (
    <V4CourseView
      course="pmq"
      tab={tab}
      days={days}
        guide={
          <div className="grid gap-4">
            <PmqCommandWordsTable />
            <PmqExamGuideSection />
            <PmqGlobalFurtherReading />
            <PmqFaqSection />
          </div>
        }
    />
  );
}

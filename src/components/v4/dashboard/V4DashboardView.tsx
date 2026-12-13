"use client";

import { useEffect } from "react";
import { DashboardHeader } from "@/components/v4/dashboard/DashboardHeader";
import { ExamCard } from "@/components/v4/dashboard/ExamCard";
import { ExamOutcome } from "@/components/v4/dashboard/ExamOutcome";
import { PlanCard } from "@/components/v4/dashboard/PlanCard";
import { ContinueCard } from "@/components/v4/dashboard/ContinueCard";
import { WeekStrip } from "@/components/v4/dashboard/WeekStrip";
import { trackV4DashboardViewed } from "@/lib/analytics/events";
import { v4Page } from "@/lib/v4/ui";
import type { V4DashboardModel } from "@/lib/v4/load-dashboard";

export function V4DashboardView({
  model,
  hideHeader = false,
}: {
  model: V4DashboardModel;
  hideHeader?: boolean;
}) {
  useEffect(() => {
    trackV4DashboardViewed({
      course: model.course,
      tier: model.tier,
      plan_state: model.plan.state,
    });
  }, [model.course, model.tier, model.plan.state]);

  const totalLos = model.course === "pfq" ? 10 : 24;

  return (
    <div className={hideHeader ? "" : v4Page}>
      {hideHeader ? null : (
        <DashboardHeader
          courses={model.courses}
          activeSlug={model.activeSlug}
          seenAt={model.profile.whats_new_seen_at}
          avatarId={model.profile.avatar_id}
        />
      )}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="grid gap-4">
          {model.plan.examPassedPrompt ? (
            <ExamOutcome examDate={model.examDate} />
          ) : (
            <ExamCard
              course={model.course}
              examDate={model.examDate}
              daysUntilExam={model.plan.daysUntilExam}
              sealedCount={model.plan.sealedCount}
              totalLos={totalLos}
              needWorkCount={model.plan.needWorkCount}
              losBehind={model.plan.losBehind}
              showDatePrompt={model.plan.showExamDatePrompt}
            />
          )}
          {!model.plan.examPassedPrompt ? (
            <PlanCard items={model.plan.items} tier={model.tier} />
          ) : null}
        </div>
        <div className="grid gap-4">
          <ContinueCard continueStudy={model.continueStudy} />
          <WeekStrip days={model.week} />
        </div>
      </div>
    </div>
  );
}

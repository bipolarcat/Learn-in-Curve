"use client";

import { useEffect } from "react";
import { DashboardHeader } from "@/components/v4/dashboard/DashboardHeader";
import { ExamCard } from "@/components/v4/dashboard/ExamCard";
import { ExamOutcome } from "@/components/v4/dashboard/ExamOutcome";
import { PlanCard } from "@/components/v4/dashboard/PlanCard";
import { SlyComposer } from "@/components/v4/dashboard/SlyComposer";
import { ContinueCard } from "@/components/v4/dashboard/ContinueCard";
import { WeekStrip } from "@/components/v4/dashboard/WeekStrip";
import { PwaHomePrompt } from "@/components/v4/pwa/PwaHomePrompt";
import { PocketPracticeCard } from "@/components/v4/dashboard/PocketPracticeCard";
import { trackV4DashboardViewed } from "@/lib/analytics/events";
import { v4Page } from "@/lib/v4/ui";
import type {
  V4DashboardFastModel,
  V4DashboardModel,
  V4DashboardSlowModel,
} from "@/lib/v4/load-dashboard";

export function V4DashboardFastView({ model }: { model: V4DashboardFastModel }) {
  return (
    <>
      <DashboardHeader
        courses={model.courses}
        activeSlug={model.activeSlug}
        seenAt={model.profile.whats_new_seen_at}
        avatarId={model.profile.avatar_id}
      />
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {model.examPassedPrompt ? (
          <ExamOutcome examDate={model.examDate} />
        ) : (
          <ExamCard
            course={model.course}
            examDate={model.examDate}
            daysUntilExam={model.daysUntilExam}
            sealedCount={model.sealedCount}
            totalLos={model.totalLos}
            needWorkCount={0}
            losBehind={0}
            showDatePrompt={model.showDatePrompt}
          />
        )}
        <div className="hidden lg:block" aria-hidden />
      </div>
      <PocketPracticeCard />
    </>
  );
}

export function V4DashboardSlowView({
  model,
}: {
  model: V4DashboardSlowModel;
}) {
  useEffect(() => {
    trackV4DashboardViewed({
      course: model.course,
      tier: model.tier,
      plan_state: model.plan.state,
    });
  }, [model.course, model.tier, model.plan.state]);

  const prompt = <PwaHomePrompt eligible={model.showHomeScreenPrompt} />;

  if (model.plan.examPassedPrompt) {
    return (
      <>
        {prompt}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="hidden lg:block" />
          <div className="grid gap-4">
            <ContinueCard continueStudy={model.continueStudy} />
            <WeekStrip days={model.week} />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {prompt}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {model.tier === "ai_pro" ? (
          <SlyComposer
            items={model.plan.items}
            course={model.course}
            daysUntilExam={model.plan.daysUntilExam}
            examWeek={model.plan.state === "exam_week"}
            restDay={model.plan.restDay}
            pacingNote={model.plan.pacingNote}
            pacingMode={model.plan.pacingMode}
          />
        ) : (
          <PlanCard
            items={model.plan.items}
            tier={model.tier}
            course={model.course}
            examWeek={model.plan.state === "exam_week"}
            dailyGoalMinutes={model.plan.dailyGoalMinutes}
            restDay={model.plan.restDay}
            pacingNote={model.plan.pacingNote}
            pacingMode={model.plan.pacingMode}
          />
        )}
        <div className="grid gap-4">
          <ContinueCard continueStudy={model.continueStudy} />
          <WeekStrip days={model.week} />
        </div>
      </div>
    </>
  );
}

/** Legacy single-shot view (non-streaming). */
export function V4DashboardView({
  model,
  hideHeader = false,
}: {
  model: V4DashboardModel;
  hideHeader?: boolean;
}) {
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
      <PwaHomePrompt eligible={model.showHomeScreenPrompt} />
      <PocketPracticeCard />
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
            model.tier === "ai_pro" ? (
              <SlyComposer
                items={model.plan.items}
                course={model.course}
                daysUntilExam={model.plan.daysUntilExam}
                examWeek={model.plan.state === "exam_week"}
                restDay={model.plan.restDay}
                pacingNote={model.plan.pacingNote}
                pacingMode={model.plan.pacingMode}
              />
            ) : (
              <PlanCard
                items={model.plan.items}
                tier={model.tier}
                course={model.course}
                examWeek={model.plan.state === "exam_week"}
                dailyGoalMinutes={model.plan.dailyGoalMinutes}
                restDay={model.plan.restDay}
                pacingNote={model.plan.pacingNote}
                pacingMode={model.plan.pacingMode}
              />
            )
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

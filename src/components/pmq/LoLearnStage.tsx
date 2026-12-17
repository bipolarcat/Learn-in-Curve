"use client";

import { BookOpen, Layers, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type {
  CoreContentBlock as CoreContentBlockType,
  KeyDefinition,
} from "@/types/pmq";
import { DefinitionsReveal } from "@/components/pmq/DefinitionsReveal";
import {
  Lo1CoreContentStudy,
  LO3_SHORT_TITLE,
} from "@/components/pmq/Lo1CoreContentStudy";
import { CoreContentBlock } from "@/components/pmq/CoreContentBlock";
import { OutcomeCodeBadge } from "@/components/pmq/OutcomeCodeBadge";
import { productSurfaceOpaque } from "@/components/ui/semantic";
import motion from "@/components/pmq/PmqMotion.module.css";
import {
  canAccessPmqInsights,
  canAccessRecallActivities,
  type PmqTier,
} from "@/lib/pmq/tiers";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { ActivityPlayCourseProvider } from "@/components/pmq/activities/ActivityPlayCourseContext";

type LoLearnStageProps = {
  loNumber: number;
  courseId?: string;
  definitions: KeyDefinition[];
  coreContent: CoreContentBlockType[];
  userTier?: PmqTier;
  /** Orient badge jump - select this outcome code on mount. */
  focusOutcomeCode?: string | null;
  onFocusOutcomeConsumed?: () => void;
};

/**
 * Every LO has now had the style pass and carries exam tips, activities and
 * worked examples, so both of these are the whole course. They are kept as
 * predicates rather than deleted outright so a single LO can be rolled back
 * if its content ever regresses; once that stops being a worry, delete both
 * and the branch below with them.
 */
const ALL_LOS = (n: number) => n >= 1 && n <= 24;
const STUDY_TREATMENT_LOS = { has: ALL_LOS };
const NOTEBOOK_LEARN_LOS = { has: ALL_LOS };

/** Same type for card titles - matches Orient heading rhythm. */
const headingClass =
  "min-w-0 w-full font-body text-lg font-semibold leading-none tracking-tight text-balance text-ink";

function PathwayGlyph({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <Icon
      className="size-7 shrink-0 text-orange sm:size-8"
      strokeWidth={1.75}
      aria-hidden
    />
  );
}

function SectionTitle({
  id,
  icon,
  children,
}: {
  id: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="flex w-full min-w-0 items-start gap-1.5 sm:gap-2">
      <PathwayGlyph icon={icon} />
      <h2 id={id} className={`min-w-0 flex-1 ${headingClass}`}>
        {children}
      </h2>
    </div>
  );
}

/**
 * Learn - notebook core on one page scroll. Key definitions live on Orient
 * for every LO. Other LOs: stacked core blocks.
 */
export function LoLearnStage({
  loNumber,
  courseId = PMQ_COURSE_ID,
  definitions,
  coreContent,
  userTier = "starter",
  focusOutcomeCode = null,
  onFocusOutcomeConsumed,
}: LoLearnStageProps) {
  const studyTables = STUDY_TREATMENT_LOS.has(loNumber);
  // Always show Pair/Group/Line icons on study LOs; LO1 playable, LO2–24 locked for Starter.
  const activities = studyTables;
  const activitiesLocked = !canAccessRecallActivities(userTier, loNumber);
  const insightsLocked = !canAccessPmqInsights(userTier, loNumber);
  const useNotebook = NOTEBOOK_LEARN_LOS.has(loNumber);
  /** Ink-stamp outcome marks - all LOs (rolled out from LO2 trial). */
  const badgeVariant = "stamp" as const;

  if (useNotebook) {
    return (
      <ActivityPlayCourseProvider loNumber={loNumber} courseId={courseId}>
      <div
        className="lo-learn-stage flex min-w-0 flex-col gap-3 sm:gap-3.5"
        aria-label="Learn"
      >
        {definitions.length > 0 ? (
          <section
            className={`${productSurfaceOpaque} ${motion.panel} min-w-0 overflow-visible p-4 sm:p-5`}
            style={{ ["--i" as string]: 0 }}
            aria-labelledby="lo-learn-definitions"
          >
            <SectionTitle id="lo-learn-definitions" icon={BookOpen}>
              Key definitions
            </SectionTitle>
            <div className="mt-1.5 w-full min-w-0 max-w-full">
              <DefinitionsReveal definitions={definitions} />
            </div>
          </section>
        ) : null}

        {coreContent.length > 0 ? (
          <Lo1CoreContentStudy
            blocks={coreContent}
            studyTables={studyTables}
            activities={activities}
            activitiesLocked={activitiesLocked}
            insightsLocked={insightsLocked}
            shortTitles={loNumber === 3 ? LO3_SHORT_TITLE : undefined}
            badgeVariant={badgeVariant}
            objectiveNumber={loNumber}
            focusOutcomeCode={focusOutcomeCode}
            onFocusOutcomeConsumed={onFocusOutcomeConsumed}
          />
        ) : null}
      </div>
      </ActivityPlayCourseProvider>
    );
  }

  return (
    <ActivityPlayCourseProvider loNumber={loNumber} courseId={courseId}>
    <div
      className="lo-learn-stage flex min-w-0 flex-col gap-3 sm:gap-3.5"
      aria-label="Learn"
    >
      {definitions.length > 0 ? (
        <section
          className={`${productSurfaceOpaque} ${motion.panel} min-w-0 overflow-visible p-4 sm:p-5`}
          style={{ ["--i" as string]: 0 }}
          aria-labelledby="lo-learn-definitions"
        >
          <SectionTitle id="lo-learn-definitions" icon={BookOpen}>
            Key definitions
          </SectionTitle>
          <div className="mt-1.5 w-full min-w-0 max-w-full">
            <DefinitionsReveal definitions={definitions} />
          </div>
        </section>
      ) : null}

      {coreContent.length > 0 ? (
        <section
          className={`${productSurfaceOpaque} ${motion.panel} min-w-0 overflow-x-clip p-4 sm:p-5`}
          style={{ ["--i" as string]: 1 }}
          aria-labelledby="lo-learn-core"
        >
          <SectionTitle id="lo-learn-core" icon={Layers}>
            Core content
          </SectionTitle>

          <div className="mt-1.5 grid w-full min-w-0 max-w-full gap-0 divide-y divide-black/[0.05] dark:divide-white/[0.08]">
            {coreContent.map((block, index) => {
              const code = block.outcome_code.toLowerCase();
              return (
                <article
                  key={block.outcome_code}
                  className={`${motion.outcome} min-w-0 py-3 first:pt-2 last:pb-0 sm:py-3.5`}
                  style={{ ["--i" as string]: index }}
                >
                  <h3
                    className={`flex min-w-0 items-start gap-2.5 ${headingClass}`}
                  >
                    <OutcomeCodeBadge
                      code={code}
                      variant={badgeVariant}
                      className="mt-0.5"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="sr-only">{code}: </span>
                      {block.outcome_title}
                    </span>
                  </h3>
                  <div className="mt-2 w-full min-w-0 max-w-full [&_.pmq-markdown]:mt-0 [&_.pmq-markdown]:w-full [&_.pmq-markdown_p]:w-full [&_.pmq-markdown_ul]:w-full [&_.pmq-markdown_ol]:w-full">
                    <CoreContentBlock
                      block={block}
                      studyTables={studyTables}
                      activities={activities}
                      activitiesLocked={activitiesLocked}
                      insightsLocked={insightsLocked}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
    </ActivityPlayCourseProvider>
  );
}

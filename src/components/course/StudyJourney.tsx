"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  CHECKPOINT_GATE_COPY,
  showCheckpointGateHint,
} from "@/components/pmq/CheckpointGateHint";
import { productActionSecondary } from "@/components/ui/semantic";
import { CtaArrow } from "@/components/stamp-chip";
import {
  collectUnlockedStages,
  type CourseStageDef,
} from "@/lib/course/stages";

function scrollStudyToTop() {
  requestAnimationFrame(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  });
}

export function StageContinueButton({
  label,
  onContinue,
  enabled = true,
  aside = null,
}: {
  label: string;
  onContinue: () => void;
  enabled?: boolean;
  /** Optional left-edge control (e.g. Learn “Back to Top”); Continue stays centred. */
  aside?: ReactNode;
}) {
  const continueBtn = (
    <button
      type="button"
      aria-disabled={!enabled}
      aria-label={!enabled ? CHECKPOINT_GATE_COPY : label}
      className={`${productActionSecondary} ${
        !enabled
          ? "!cursor-not-allowed !border-ink/10 !bg-transparent !text-ink/30 hover:!bg-transparent hover:!text-ink/30 hover:!opacity-100 active:!bg-transparent active:!opacity-100"
          : ""
      }`}
      onClick={(event) => {
        event.preventDefault();
        if (!enabled) {
          showCheckpointGateHint("bottom-center");
          return;
        }
        onContinue();
      }}
    >
      {label}
      <CtaArrow className="!h-3.5 !w-3.5" />
    </button>
  );

  const reason = !enabled ? (
    <p className="m-0 mt-2 text-center font-body text-[13px] leading-snug text-ink/60" role="status">
      {CHECKPOINT_GATE_COPY}
    </p>
  ) : null;

  if (!aside) {
    return (
      <div className="mt-6 flex flex-col items-center sm:mt-8">
        {continueBtn}
        {reason}
      </div>
    );
  }

  return (
    <div className="mt-3 sm:mt-4">
      <div className="mb-2 flex justify-start sm:mb-2.5">{aside}</div>
      <div className="flex flex-col items-center">
        {continueBtn}
        {reason}
      </div>
    </div>
  );
}

export type StudyJourneyChromeContext<TId extends string> = {
  stages: CourseStageDef<TId>[];
  currentId: TId;
  unlockedIds: Set<TId>;
  lockedIds: Set<TId>;
  selectStage: (id: TId) => void;
  continueLabel: string | null;
  onContinue: () => void;
  continueEnabled: boolean;
  optimisticCompletionPercent: number;
  isLast: boolean;
  showAdvance: boolean;
};

type StudyJourneyProps<TId extends string> = {
  /** Stable key for this unit (LO number / objective) - init once per key. */
  unitKey: string | number;
  stages: CourseStageDef<TId>[];
  sealed: boolean;
  /** Stage id that means "quiz/drill done" when quizCompleted flips true. */
  quizStageId?: TId;
  quizCompleted?: boolean;
  checkpointStageId: TId;
  dbReachedStageIds?: TId[];
  /** Stage ids that have a timestamp column (for optimistic %). */
  timestampStageIds: readonly TId[];
  completionPercent?: number;
  progressUnitPercent: number;
  /** When continuing from `fromId`, which stages become done (default: just fromId). */
  stagesCompletedOnAdvance?: (fromId: TId) => TId[];
  /** Override next stage index after leaving `fromId` (e.g. skip Pro media). */
  resolveNextIndex?: (fromId: TId, fromIndex: number, stageIds: TId[]) => number;
  onStagesMarkedDone?: (stageIds: TId[]) => void;
  lockedIds?: Set<TId>;
  /** Label override while on a given stage (e.g. "Continue to Apply"). */
  continueLabelFor?: (currentId: TId, defaultLabel: string) => string;
  /** Optional control beside the bottom Continue (e.g. Learn back-to-top). */
  continueAsideFor?: (currentId: TId) => ReactNode;
  checkpointContinueLabel: string;
  /** Chrome “Next” label on the last stage. Defaults to "Next LO". */
  headerLastContinueLabel?: string;
  checkpointReady: boolean;
  onCheckpointContinue: () => void;
  /**
   * When false, hide the bottom Continue on the last (checkpoint) stage.
   * PFQ uses in-panel Previous/Next instead. PMQ keeps the bottom button.
   */
  showCheckpointContinueButton?: boolean;
  /**
   * Optional landing stage (from `?stage=`). Ignored when gated or unknown.
   * Default remains Orient.
   */
  openStageId?: TId;
  srTitle: string;
  renderChrome: (ctx: StudyJourneyChromeContext<TId>) => ReactNode;
  /** Replaces the default wide column. v4 lessons use a 720px reading measure. */
  contentClassName?: string;
  renderStage: (
    stageId: TId,
    helpers: {
      selectStage: (id: TId) => void;
      /**
       * Jump to a later stage, marking every stage from the current one up to
       * (but not including) the target as Continue-done - same unlock effect as
       * tapping Continue, without requiring the bottom button.
       */
      jumpToStage: (id: TId) => void;
    },
  ) => ReactNode;
};

/**
 * Course-agnostic pathway shell: unlock, continue, scroll, optimistic %.
 * Opens Orient unless `?stage=` names an unlocked stage. Sealed units are
 * review-only (every stage unlocked), so the param still wins. PMQ and PFQ
 * supply stage lists and render functions - this file must not import either
 * course's content components.
 */
export function StudyJourney<TId extends string>({
  unitKey,
  stages,
  sealed,
  quizStageId,
  quizCompleted = false,
  checkpointStageId,
  dbReachedStageIds = [],
  timestampStageIds,
  completionPercent = 0,
  progressUnitPercent,
  stagesCompletedOnAdvance,
  resolveNextIndex,
  onStagesMarkedDone,
  lockedIds: lockedIdsProp,
  continueLabelFor,
  continueAsideFor,
  checkpointContinueLabel,
  headerLastContinueLabel = "Next LO",
  checkpointReady,
  onCheckpointContinue,
  showCheckpointContinueButton = true,
  openStageId,
  srTitle,
  renderChrome,
  renderStage,
  contentClassName = "mx-auto w-full min-w-0 max-w-wrap",
}: StudyJourneyProps<TId>) {
  const [, startStageTransition] = useTransition();
  const stageIdsKey = stages.map((s) => s.id).join("|");
  const stageIds = useMemo(
    () => stageIdsKey.split("|") as TId[],
    [stageIdsKey],
  );

  const [currentId, setCurrentId] = useState<TId>(
    () => stages[0]?.id ?? ("" as TId),
  );
  const [doneIds, setDoneIds] = useState<Set<TId>>(() => new Set());
  const [visitedIds, setVisitedIds] = useState<Set<TId>>(
    () => new Set([stages[0]?.id].filter(Boolean) as TId[]),
  );
  const prevSealedRef = useRef<boolean | null>(null);
  const openedForUnitRef = useRef<string | number | null>(null);
  const dbDoneCountRef = useRef(0);

  useEffect(() => {
    const dbDone = dbReachedStageIds.filter((id) => stageIds.includes(id));
    const wasReset = dbDone.length < dbDoneCountRef.current;
    dbDoneCountRef.current = dbDone.length;
    if (wasReset) openedForUnitRef.current = null;

    setDoneIds((prev) => {
      if (wasReset) return new Set(dbDone);
      const next = new Set(prev);
      for (const id of dbDone) next.add(id);
      return next;
    });

    setVisitedIds((prev) => {
      if (wasReset) return new Set(dbDone);
      const next = new Set(prev);
      for (const id of dbDone) next.add(id);
      return next;
    });

    // Honour `?stage=` when the stage is unlocked. Gated stages stay gated.
    // Sealed units unlock every stage (review), so the param still wins.
    if (openedForUnitRef.current === unitKey) return;
    openedForUnitRef.current = unitKey;
    const requested =
      openStageId && stageIds.includes(openStageId) ? openStageId : null;
    if (sealed) {
      setCurrentId(requested ?? checkpointStageId);
      return;
    }
    const firstIncomplete =
      stageIds.find((id) => !dbDone.includes(id)) ?? stageIds[0]!;
    const requestedIdx = requested ? stageIds.indexOf(requested) : -1;
    const frontierIdx = stageIds.indexOf(firstIncomplete);
    const allowed =
      requested && (dbDone.includes(requested) || requestedIdx <= frontierIdx);
    setCurrentId(allowed ? requested : stageIds[0]!);
  }, [unitKey, stageIds, dbReachedStageIds, sealed, openStageId, checkpointStageId]);

  useEffect(() => {
    if (sealed) {
      setDoneIds(new Set(stageIds));
      if (prevSealedRef.current !== true) {
        const requested =
          openStageId && stageIds.includes(openStageId)
            ? openStageId
            : checkpointStageId;
        setCurrentId(requested);
      }
    } else if (quizCompleted && quizStageId) {
      setDoneIds((prev) => {
        const next = new Set(prev);
        next.add(quizStageId);
        return next;
      });
    }
    prevSealedRef.current = sealed;
  }, [
    sealed,
    stageIds,
    quizCompleted,
    quizStageId,
    checkpointStageId,
    openStageId,
  ]);

  useEffect(() => {
    setVisitedIds((prev) => {
      if (prev.has(currentId)) return prev;
      const next = new Set(prev);
      next.add(currentId);
      return next;
    });
  }, [currentId]);

  const unlockedIds = useMemo(
    () =>
      collectUnlockedStages(
        stageIds,
        doneIds,
        visitedIds,
        currentId,
        sealed,
      ),
    [stageIds, doneIds, visitedIds, currentId, sealed],
  );

  const selectStage = useCallback(
    (id: TId) => {
      if (!unlockedIds.has(id)) return;
      if (id === currentId) return;
      startStageTransition(() => setCurrentId(id));
    },
    [unlockedIds, currentId, startStageTransition],
  );

  const jumpToStage = useCallback(
    (id: TId) => {
      const targetIdx = stageIds.indexOf(id);
      const currentIdx = stageIds.indexOf(currentId);
      if (targetIdx < 0 || currentIdx < 0) return;
      if (targetIdx === currentIdx) {
        startStageTransition(() => setCurrentId(id));
        return;
      }
      if (targetIdx < currentIdx) {
        // Only revisit already-unlocked earlier stages.
        if (unlockedIds.has(id)) {
          startStageTransition(() => setCurrentId(id));
        }
        return;
      }

      const newlyDone: TId[] = [];
      for (let i = currentIdx; i < targetIdx; i++) {
        const stage = stageIds[i];
        if (stage) newlyDone.push(stage);
      }

      startStageTransition(() => {
        setDoneIds((prev) => {
          const next = new Set(prev);
          for (const doneId of newlyDone) next.add(doneId);
          return next;
        });
        setCurrentId(id);
      });
      scrollStudyToTop();
      window.setTimeout(() => onStagesMarkedDone?.(newlyDone), 0);
    },
    [stageIds, currentId, unlockedIds, onStagesMarkedDone, startStageTransition],
  );

  const advance = useCallback(() => {
    const idx = stageIds.indexOf(currentId);
    if (idx < 0 || idx >= stageIds.length - 1) return;

    const nextIdx = resolveNextIndex
      ? resolveNextIndex(currentId, idx, stageIds)
      : idx + 1;
    const nextId = stageIds[nextIdx];
    if (!nextId) return;

    const newlyDone = stagesCompletedOnAdvance
      ? stagesCompletedOnAdvance(currentId)
      : [currentId];

    startStageTransition(() => {
      setDoneIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyDone) next.add(id);
        return next;
      });
      setCurrentId(nextId);
    });
    scrollStudyToTop();
    window.setTimeout(() => onStagesMarkedDone?.(newlyDone), 0);
  }, [
    currentId,
    stageIds,
    resolveNextIndex,
    stagesCompletedOnAdvance,
    onStagesMarkedDone,
    startStageTransition,
  ]);

  const timestampSet = useMemo(
    () => new Set(timestampStageIds),
    [timestampStageIds],
  );

  const optimisticCompletionPercent = useMemo(() => {
    const dbReached = new Set(dbReachedStageIds);
    let pendingUnits = 0;
    for (const id of doneIds) {
      if (timestampSet.has(id) && !dbReached.has(id)) pendingUnits += 1;
    }
    return Math.min(
      100,
      completionPercent + pendingUnits * progressUnitPercent,
    );
  }, [
    completionPercent,
    doneIds,
    dbReachedStageIds,
    timestampSet,
    progressUnitPercent,
  ]);

  const currentStage = stages.find((s) => s.id === currentId) ?? stages[0];
  const isLast = currentId === checkpointStageId;
  const showAdvance = !isLast && !!currentStage;
  const lockedIds = lockedIdsProp ?? new Set<TId>();

  const rawContinue = currentStage?.continueLabel ?? "";
  const continueLabel = !showAdvance
    ? null
    : continueLabelFor
      ? continueLabelFor(currentId, rawContinue)
      : rawContinue;

  const headerContinueLabel = isLast ? headerLastContinueLabel : continueLabel;
  const headerOnContinue = isLast ? onCheckpointContinue : advance;
  const continueEnabled = !isLast || checkpointReady;

  const chrome = renderChrome({
    stages,
    currentId,
    unlockedIds,
    lockedIds,
    selectStage,
    continueLabel: headerContinueLabel,
    onContinue: headerOnContinue,
    continueEnabled,
    optimisticCompletionPercent,
    isLast,
    showAdvance,
  });

  return (
    <>
      {chrome}
      <main className="w-full px-3 pb-28 pt-4 sm:px-5 sm:pb-24 sm:pt-6">
        <h1 className="sr-only">{srTitle}</h1>
        <div className={contentClassName}>
          {renderStage(currentId, { selectStage, jumpToStage })}

          {isLast ? (
            showCheckpointContinueButton ? (
              <StageContinueButton
                key="checkpoint-continue"
                label={checkpointContinueLabel}
                onContinue={onCheckpointContinue}
                enabled={continueEnabled}
                aside={continueAsideFor?.(currentId) ?? null}
              />
            ) : null
          ) : showAdvance && continueLabel ? (
            <StageContinueButton
              key={currentId}
              label={continueLabel}
              onContinue={advance}
              aside={continueAsideFor?.(currentId) ?? null}
            />
          ) : null}
        </div>
      </main>
    </>
  );
}

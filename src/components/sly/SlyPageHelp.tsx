"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { productActionSecondary } from "@/components/ui/semantic";
import {
  slyPageHelpKickoff,
  type SlyPageTask,
} from "@/lib/sly/page-help";

export type SlyPageHelpActive = {
  nonce: number;
  scrollY: number;
  task: SlyPageTask;
  stage: string;
  stageLabel: string;
  loNumber: number;
  slideId?: string;
  questionId?: string;
  questionType?: string;
  learnerAnswer?: string;
  detailLabel?: string;
  answeredIds?: string[];
};

type OpenRequest = {
  task: SlyPageTask;
  stage: string;
  stageLabel: string;
  loNumber?: number;
  slideId?: string;
  questionId?: string;
  questionType?: string;
  learnerAnswer?: string;
  detailLabel?: string;
  answeredIds?: string[];
};

type SlyPageHelpContextValue = {
  enabled: boolean;
  courseKey: "pmq" | "pfq";
  courseId: string;
  loNumber: number;
  active: SlyPageHelpActive | null;
  open: (request: OpenRequest) => void;
  clear: () => void;
};

const SlyPageHelpContext = createContext<SlyPageHelpContextValue | null>(null);

const DISABLED_PAGE_HELP: SlyPageHelpContextValue = {
  enabled: false,
  courseKey: "pmq",
  courseId: "",
  loNumber: 1,
  active: null,
  open: () => {},
  clear: () => {},
};

export function SlyPageHelpProvider({
  enabled,
  courseKey,
  courseId,
  loNumber,
  children,
}: {
  enabled: boolean;
  courseKey: "pmq" | "pfq";
  courseId: string;
  loNumber: number;
  children: ReactNode;
}) {
  const [active, setActive] = useState<SlyPageHelpActive | null>(null);
  const nonceRef = useRef(0);

  const open = useCallback(
    (request: OpenRequest) => {
      if (!enabled) return;
      const nextLo = request.loNumber ?? loNumber;
      if (!Number.isInteger(nextLo) || nextLo < 1) return;
      nonceRef.current += 1;
      const scrollY = typeof window === "undefined" ? 0 : window.scrollY;
      setActive({
        nonce: nonceRef.current,
        scrollY,
        task: request.task,
        stage: request.stage,
        stageLabel: request.stageLabel,
        loNumber: nextLo,
        slideId: request.slideId,
        questionId: request.questionId,
        questionType: request.questionType,
        learnerAnswer: request.learnerAnswer,
        detailLabel: request.detailLabel,
        answeredIds: request.answeredIds,
      });
    },
    [enabled, loNumber],
  );

  const clear = useCallback(() => {
    setActive(null);
  }, []);

  const value = useMemo(
    () => ({
      enabled,
      courseKey,
      courseId,
      loNumber,
      active: enabled ? active : null,
      open,
      clear,
    }),
    [active, clear, courseId, courseKey, enabled, loNumber, open],
  );

  return (
    <SlyPageHelpContext.Provider value={value}>
      {children}
    </SlyPageHelpContext.Provider>
  );
}

export function useSlyPageHelp(): SlyPageHelpContextValue {
  return useContext(SlyPageHelpContext) ?? DISABLED_PAGE_HELP;
}

export function SlyPageHelpButton({
  task,
  stage,
  stageLabel,
  loNumber,
  slideId,
  questionId,
  questionType,
  learnerAnswer,
  detailLabel,
  answeredIds,
  className = "",
}: OpenRequest & { className?: string }) {
  const help = useSlyPageHelp();
  if (!help.enabled) return null;
  const label = slyPageHelpKickoff(task);
  return (
    <button
      type="button"
      data-sly-page-help={task}
      className={`${productActionSecondary} mt-3 w-fit ${className}`}
      onClick={() =>
        help.open({
          task,
          stage,
          stageLabel,
          loNumber,
          slideId,
          questionId,
          questionType,
          learnerAnswer,
          detailLabel,
          answeredIds,
        })
      }
    >
      {label}
    </button>
  );
}

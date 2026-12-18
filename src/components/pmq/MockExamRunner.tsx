"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  finalizeMockExam,
  getFinalizedMockReview,
  getMockExamResultSummary,
  setMockCurrentQuestion,
  startMockExamSession,
  startMockPartTwo,
  submitMockAttempt,
  submitMockPart,
  toggleMockQuestionFlag,
} from "@/lib/pmq/mock-actions";
import {
  formatExamTime,
  overallSecondsRemaining,
  partDurationMinutes,
} from "@/lib/pmq/mock-domain";
import { PMQ_SLUG } from "@/lib/pmq/constants";
import {
  trackMockBreakStarted,
  trackMockExamFinalized,
  trackMockExamExpired,
  trackMockExamStarted,
  trackMockPartSubmitted,
  trackMockPartTwoStarted,
  trackMockReviewOpened,
} from "@/lib/analytics/events";
import {
  InlineDropdownResponseFields,
  McqResponseFields,
} from "@/components/pmq/QuestionResponseFields";
import {
  productSurface,
} from "@/components/ui/semantic";
import { Spinner } from "@/components/ui/spinner";
import { Flag } from "lucide-react";
import styles from "@/components/pmq/MockExamRunner.module.css";
import { V4PmqMockExtras } from "@/components/v4/mock/V4PmqMockExtras";
import { paperHasNoAnswers } from "@/lib/v4/mock-results";
import { SlyPageHelpButton } from "@/components/sly/SlyPageHelp";
import { formatLearnerAnswer } from "@/lib/sly/page-help";
import { loNumberFromLabel } from "@/lib/pmq/lo-number";
import type { MockScoreBreakdown } from "@/lib/pmq/mock-scoring";
import type {
  ExamSession,
  ExamSessionStatus,
  MockAttempt,
  MockExamConfig,
  MockExamReview,
  MockExamSet,
  MockExamTier,
  PublicMockQuestion,
} from "@/types/pmq";

type Phase = "start" | "exam" | "break" | "grading" | "results";
type Answer = string | Record<string, string>;

type Props = {
  tier: MockExamTier;
  examSet: MockExamSet;
  mockConfig: MockExamConfig;
  questions: PublicMockQuestion[];
  activeSession: ExamSession | null;
  initialAttempts: MockAttempt[];
  initialFlags: string[];
  isDemo: boolean;
  v4App?: boolean;
  /** Phase 3 mock skin (LIC-224). Visual only. */
  v4Mock?: boolean;
  /** Push live overall remaining + part into the course sub-header. */
  onTimerMeta?: (meta: {
    phase: Phase;
    overallRemaining: number;
    currentPart: 1 | 2;
  }) => void;
};

function secondsUntil(iso: string | null): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 1000));
}

function attemptsToAnswers(attempts: MockAttempt[]): Map<string, Answer> {
  return new Map(
    attempts.flatMap((attempt) =>
      attempt.submitted_answer == null
        ? []
        : [[attempt.question_id, attempt.submitted_answer]],
    ),
  );
}

function answerIsComplete(question: PublicMockQuestion, answer?: Answer): boolean {
  if (question.question_type === "select_from_list") {
    if (!answer || typeof answer !== "object") return false;
    const options = (question.options as Record<string, string[]>) ?? {};
    return Object.keys(options).every((key) => Boolean(answer[key]?.trim()));
  }
  return typeof answer === "string" && answer.trim().length > 0;
}

function initialPhase(session: ExamSession | null): Phase {
  if (!session) return "start";
  if (session.status === "break") return "break";
  // Defensive: any pre-launch session stuck in the old self-assessing status
  // just resumes into the grading phase (finalize is idempotent).
  if (session.status === "self_assessing") return "grading";
  if (session.status === "grading") return "grading";
  // Terminal scored sittings (full finalize, clock expiry, or manual abandon).
  if (
    session.status === "finalized" ||
    session.status === "expired" ||
    session.status === "abandoned"
  )
    return "results";
  return "exam";
}

function initialQuestionIndex(
  questions: PublicMockQuestion[],
  session: ExamSession | null,
  attempts: MockAttempt[],
): number {
  if (session?.current_question_id) {
    const persisted = questions.findIndex(
      (question) => question.id === session.current_question_id,
    );
    if (persisted >= 0) return persisted;
  }
  const part = session?.current_part ?? 1;
  const answered = new Set(attempts.map((attempt) => attempt.question_id));
  const firstUnanswered = questions.findIndex(
    (question) => question.part === part && !answered.has(question.id),
  );
  if (firstUnanswered >= 0) return firstUnanswered;
  return Math.max(
    0,
    questions.findIndex((question) => question.part === part),
  );
}

export function MockExamRunner({
  tier,
  examSet,
  mockConfig,
  questions,
  activeSession,
  initialAttempts,
  initialFlags,
  isDemo,
  v4App = false,
  v4Mock = false,
  onTimerMeta,
}: Props) {
  const skinClass = v4Mock ? styles.v4Root : undefined;
  const [phase, setPhase] = useState<Phase>(() => initialPhase(activeSession));
  const [sessionId, setSessionId] = useState(activeSession?.id ?? null);
  const [currentPart, setCurrentPart] = useState<1 | 2>(
    activeSession?.current_part ?? 1,
  );
  const [deadlineAt, setDeadlineAt] = useState<string | null>(
    activeSession?.current_part === 2
      ? activeSession.part_2_deadline_at
      : activeSession?.part_1_deadline_at ?? activeSession?.deadline_at ?? null,
  );
  const [breakEndsAt, setBreakEndsAt] = useState(
    activeSession?.break_ends_at ?? null,
  );
  const [remaining, setRemaining] = useState(() => secondsUntil(deadlineAt));
  const [breakRemaining, setBreakRemaining] = useState(() =>
    secondsUntil(activeSession?.break_ends_at ?? null),
  );
  const [questionIndex, setQuestionIndex] = useState(() =>
    initialQuestionIndex(questions, activeSession, initialAttempts),
  );
  const [answers, setAnswers] = useState(() =>
    attemptsToAnswers(initialAttempts),
  );
  const [flags, setFlags] = useState(() => new Set(initialFlags));
  const [confirmPart, setConfirmPart] = useState<1 | 2 | null>(null);
  const [finalScore, setFinalScore] = useState(
    activeSession?.total_score ?? null,
  );
  const [passed, setPassed] = useState(activeSession?.passed ?? null);
  const [sessionStatus, setSessionStatus] = useState<ExamSessionStatus | null>(
    activeSession?.status ?? null,
  );
  const [scoreBreakdown, setScoreBreakdown] =
    useState<MockScoreBreakdown | null>(null);
  const [reviews, setReviews] = useState<MockExamReview[] | null>(null);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [showReview, setShowReview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [pending, startTransition] = useTransition();
  const [submittingPart, setSubmittingPart] = useState(false);
  const [startingPart2, setStartingPart2] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const expiryHandled = useRef(false);
  const breakHandled = useRef(false);
  const expiredTracked = useRef(false);
  const writtenSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const title = `Mock Exam ${examSet}`;
  const currentQuestion = questions[questionIndex];
  const partQuestions = useMemo(
    () => questions.filter((question) => question.part === currentPart),
    [currentPart, questions],
  );
  const partMinutes = partDurationMinutes(mockConfig);
  const overallRemaining = overallSecondsRemaining(
    currentPart,
    remaining,
    partMinutes,
  );

  useEffect(() => {
    onTimerMeta?.({ phase, overallRemaining, currentPart });
  }, [onTimerMeta, phase, overallRemaining, currentPart]);

  useEffect(() => {
    if (!activeSession?.justExpired || expiredTracked.current) return;
    expiredTracked.current = true;
    trackMockExamExpired({
      exam_set: examSet,
      total_score: activeSession.total_score ?? 0,
      part_1_submitted: !!activeSession.part_1_submitted_at,
      part_2_submitted: !!activeSession.part_2_submitted_at,
    });
  }, [activeSession, examSet]);

  const reportError = useCallback((message: string) => {
    setError(message);
    requestAnimationFrame(() => errorRef.current?.focus());
  }, []);

  const applyFinalResult = useCallback(
    (result: {
      totalScore?: number;
      passed?: boolean;
      status?: string;
      breakdown?: MockScoreBreakdown;
    }) => {
      setFinalScore(result.totalScore ?? 0);
      setPassed(result.passed ?? false);
      if (result.status) {
        setSessionStatus(result.status as ExamSessionStatus);
      }
      if (result.breakdown) setScoreBreakdown(result.breakdown);
      setPhase("results");
      setAnnouncement("Exam finalized. Results are ready.");
    },
    [],
  );

  const handleFinalizationResult = useCallback(
    async (
      result:
        | Awaited<ReturnType<typeof finalizeMockExam>>
        | Awaited<ReturnType<typeof submitMockPart>>,
    ) => {
      if ("error" in result && result.error) {
        reportError(result.error);
        setPhase("grading");
        return;
      }
      if ("totalScore" in result) applyFinalResult(result);
    },
    [applyFinalResult, reportError],
  );

  const finish = useCallback(() => {
    if (!sessionId) return;
    setError(null);
    setPhase("grading");
    startTransition(async () => {
      const result = await finalizeMockExam({ sessionId });
      if (!("error" in result && result.error) && "totalScore" in result) {
        trackMockExamFinalized({
          exam_set: examSet,
          total_score: result.totalScore ?? 0,
          max_score: mockConfig.total_marks,
          passed: result.passed ?? false,
        });
      }
      await handleFinalizationResult(result);
    });
  }, [examSet, handleFinalizationResult, mockConfig.total_marks, sessionId]);

  useEffect(() => {
    if (!deadlineAt || phase !== "exam") return;
    const tick = () => setRemaining(secondsUntil(deadlineAt));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadlineAt, phase]);

  useEffect(() => {
    if (!breakEndsAt || phase !== "break") return;
    const tick = () => setBreakRemaining(secondsUntil(breakEndsAt));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [breakEndsAt, phase]);

  const submitPartNow = useCallback(
    (part: 1 | 2) => {
      if (!sessionId || submittingPart) return;
      setError(null);
      setSubmittingPart(true);
      void (async () => {
        try {
          const partQs = questions.filter((question) => question.part === part);
          const answeredCount = partQs.filter((question) =>
            answerIsComplete(question, answers.get(question.id)),
          ).length;
          const result =
            isDemo && sessionId === "demo"
              ? part === 1
                ? {
                    ok: true as const,
                    breakEndsAt: new Date(
                      Date.now() + mockConfig.break_duration_minutes * 60_000,
                    ).toISOString(),
                  }
                : { ok: true as const, totalScore: 0, passed: false }
              : await submitMockPart({ sessionId, part });
          if ("error" in result && result.error) {
            reportError(result.error);
            return;
          }
          setConfirmPart(null);
          trackMockPartSubmitted({
            exam_set: examSet,
            part,
            answered_count: answeredCount,
            question_count: partQs.length,
          });
          if (part === 1 && "breakEndsAt" in result) {
            trackMockBreakStarted({ exam_set: examSet });
            setBreakEndsAt(result.breakEndsAt ?? null);
            setBreakRemaining(secondsUntil(result.breakEndsAt ?? null));
            setPhase("break");
            setAnnouncement("Part 1 submitted. Your optional break has started.");
            return;
          }
          if ("totalScore" in result) {
            trackMockExamFinalized({
              exam_set: examSet,
              total_score: result.totalScore ?? 0,
              max_score: mockConfig.total_marks,
              passed: result.passed ?? false,
            });
          }
          setPhase("grading");
          await handleFinalizationResult(result);
        } finally {
          setSubmittingPart(false);
        }
      })();
    },
    [
      answers,
      examSet,
      handleFinalizationResult,
      isDemo,
      mockConfig.break_duration_minutes,
      mockConfig.total_marks,
      questions,
      reportError,
      sessionId,
      submittingPart,
    ],
  );

  useEffect(() => {
    if (
      remaining === 0 &&
      deadlineAt &&
      phase === "exam" &&
      !expiryHandled.current
    ) {
      expiryHandled.current = true;
      setAnnouncement(`Part ${currentPart} time expired. Saved answers are locked.`);
      submitPartNow(currentPart);
    }
  }, [currentPart, deadlineAt, phase, remaining, submitPartNow]);

  const continueAfterBreak = useCallback(() => {
    if (!sessionId || startingPart2) return;
    setError(null);
    setStartingPart2(true);
    void (async () => {
      try {
        const result =
          isDemo && sessionId === "demo"
            ? {
                ok: true as const,
                deadlineAt: new Date(
                  Date.now() + partMinutes * 60_000,
                ).toISOString(),
              }
            : await startMockPartTwo(sessionId);
        if ("error" in result && result.error) {
          reportError(result.error);
          return;
        }
        const nextDeadline = result.deadlineAt ?? null;
        const firstPartTwoIndex = questions.findIndex(
          (question) => question.part === 2,
        );
        trackMockPartTwoStarted({ exam_set: examSet });
        setCurrentPart(2);
        setQuestionIndex(Math.max(0, firstPartTwoIndex));
        setDeadlineAt(nextDeadline);
        setRemaining(secondsUntil(nextDeadline));
        expiryHandled.current = false;
        setPhase("exam");
        setAnnouncement("Part 2 started. Part 1 is locked.");
      } finally {
        setStartingPart2(false);
      }
    })();
  }, [
    examSet,
    isDemo,
    partMinutes,
    questions,
    reportError,
    sessionId,
    startingPart2,
  ]);

  useEffect(() => {
    if (
      phase === "break" &&
      breakEndsAt &&
      breakRemaining === 0 &&
      !breakHandled.current
    ) {
      breakHandled.current = true;
      continueAfterBreak();
    }
  }, [breakEndsAt, breakRemaining, continueAfterBreak, phase]);

  useEffect(() => {
    if (phase !== "results" || !sessionId || isDemo) return;
    if (scoreBreakdown) return;
    void getMockExamResultSummary(sessionId).then((result) => {
      if (result.error || !result.breakdown) return;
      setScoreBreakdown(result.breakdown);
      if (result.totalScore != null) setFinalScore(result.totalScore);
      if (result.passed != null) setPassed(result.passed);
      if (result.status) setSessionStatus(result.status as ExamSessionStatus);
    });
  }, [phase, sessionId, isDemo, scoreBreakdown]);

  const begin = () => {
    setError(null);
    startTransition(async () => {
      const result = await startMockExamSession({ tier, examSet });
      if (result.error) {
        reportError(result.error);
        return;
      }
      if (
        result.status === "finalized" ||
        result.status === "expired" ||
        result.status === "abandoned"
      ) {
        window.location.reload();
        return;
      }
      trackMockExamStarted({ exam_set: examSet, tier });
      const id = result.demo ? "demo" : (result.sessionId ?? null);
      const nextDeadline =
        result.deadlineAt ??
        new Date(Date.now() + partMinutes * 60_000).toISOString();
      setSessionId(id);
      setCurrentPart(1);
      setDeadlineAt(nextDeadline);
      setRemaining(secondsUntil(nextDeadline));
      setQuestionIndex(0);
      setAnswers(new Map());
      setFlags(new Set());
      setPhase("exam");
      setAnnouncement(`${title} started. This is your only attempt.`);
    });
  };

  const persistAnswer = useCallback(
    async (question: PublicMockQuestion, answer: Answer) => {
      if (!sessionId || !answerIsComplete(question, answer)) return true;
      if (isDemo && sessionId === "demo") return true;
      const result = await submitMockAttempt({
        sessionId,
        questionId: question.id,
        submittedAnswer: answer,
      });
      if ("error" in result && result.error) {
        if ("expired" in result && result.expired) {
          submitPartNow(currentPart);
        } else {
          reportError(result.error);
        }
        return false;
      }
      return true;
    },
    [currentPart, isDemo, reportError, sessionId, submitPartNow],
  );

  const updateAnswer = (answer: Answer) => {
    if (!currentQuestion) return;
    setAnswers((previous) => new Map(previous).set(currentQuestion.id, answer));
    if (writtenSaveTimer.current) clearTimeout(writtenSaveTimer.current);
    if (
      currentQuestion.question_type === "multiple_choice" ||
      currentQuestion.question_type === "select_from_list"
    ) {
      void persistAnswer(currentQuestion, answer);
    } else {
      writtenSaveTimer.current = setTimeout(() => {
        void persistAnswer(currentQuestion, answer);
      }, 700);
    }
  };

  useEffect(
    () => () => {
      if (writtenSaveTimer.current) clearTimeout(writtenSaveTimer.current);
    },
    [],
  );

  const goToQuestion = (
    nextIndex: number,
    options?: { scrollToTop?: boolean },
  ) => {
    const next = questions[nextIndex];
    if (!next || next.part !== currentPart || phase !== "exam") return;
    if (submittingPart) return;

    const fromQuestion = currentQuestion;
    const fromAnswer = fromQuestion
      ? answers.get(fromQuestion.id)
      : undefined;

    // Instant UI - persist in the background so exam nav never waits on the network.
    setQuestionIndex(nextIndex);
    setAnnouncement(`Question ${nextIndex + 1}.`);
    if (options?.scrollToTop) {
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

    void (async () => {
      if (fromQuestion && fromAnswer) {
        await persistAnswer(fromQuestion, fromAnswer);
      }
      if (!(isDemo && sessionId === "demo") && sessionId) {
        const result = await setMockCurrentQuestion({
          sessionId,
          questionId: next.id,
        });
        if (result.error) reportError(result.error);
      }
    })();
  };

  const toggleFlag = () => {
    if (!currentQuestion || !sessionId) return;
    const flagged = !flags.has(currentQuestion.id);
    setFlags((previous) => {
      const next = new Set(previous);
      if (flagged) next.add(currentQuestion.id);
      else next.delete(currentQuestion.id);
      return next;
    });
    if (isDemo && sessionId === "demo") return;
    // Keep this off the shared `pending` transition - otherwise Submit/nav
    // briefly disable and flicker while the flag save round-trips.
    void toggleMockQuestionFlag({
      sessionId,
      questionId: currentQuestion.id,
      flagged,
    }).then((result) => {
      if (!result.error) return;
      setFlags((previous) => {
        const next = new Set(previous);
        if (flagged) next.delete(currentQuestion.id);
        else next.add(currentQuestion.id);
        return next;
      });
      reportError(result.error);
    });
  };

  const loadReview = () => {
    if (!sessionId) return;
    trackMockReviewOpened({
      exam_set: examSet,
      status: sessionStatus ?? "finalized",
    });
    if (reviews) {
      setShowReview(true);
      return;
    }
    startTransition(async () => {
      const result = await getFinalizedMockReview(sessionId);
      if (result.error || !result.reviews) {
        reportError(result.error ?? "Could not load answer review.");
        return;
      }
      if (result.breakdown) setScoreBreakdown(result.breakdown);
      if (result.status) setSessionStatus(result.status as ExamSessionStatus);
      const ordered = [...result.reviews].sort(
        (a, b) => a.part - b.part || a.position - b.position,
      );
      setReviews(ordered);
      setReviewIndex(0);
      setShowReview(true);
    });
  };

  useEffect(() => {
    if (!v4App || phase !== "results" || !sessionId || reviews) return;
    void getFinalizedMockReview(sessionId).then((result) => {
      if (result.error || !result.reviews) return;
      if (result.breakdown) setScoreBreakdown(result.breakdown);
      const ordered = [...result.reviews].sort(
        (a, b) => a.part - b.part || a.position - b.position,
      );
      setReviews(ordered);
    });
  }, [v4App, phase, sessionId, reviews]);

  if (questions.length === 0) {
    return (
      <div className={`${productSurface} p-8 text-center`} role="status">
        Mock exam questions are not available.
      </div>
    );
  }

  const answeredInPart = partQuestions.filter((question) =>
    answerIsComplete(question, answers.get(question.id)),
  ).length;
  const flaggedInPart = partQuestions.filter((question) =>
    flags.has(question.id),
  ).length;

  return (
    <div className={`relative ${skinClass ?? ""}`.trim()} data-v4-mock={v4Mock ? "" : undefined}>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {error ? (
        <div
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="mb-5 rounded-xl border border-rust/30 bg-rust/10 p-4 text-sm text-rust outline-none focus:ring-2 focus:ring-rust"
        >
          {error}
        </div>
      ) : null}

      {phase === "start" ? (
        <section
          className={styles.startCard}
          aria-labelledby="mock-exam-start-title"
        >
          <h1 id="mock-exam-start-title" className={styles.startTitle}>
            {title}
          </h1>
          <p className={styles.startMeta}>
            2 parts · 75 minutes each · optional 30-minute break
          </p>
          <p className={styles.startNotice}>
            You can leave and resume, but the timer keeps running. Starting uses
            your only attempt at this paper.
          </p>
          <button
            type="button"
            onClick={begin}
            disabled={pending}
            aria-busy={pending}
            aria-label={pending ? "Starting exam" : "Start Exam"}
            className={styles.startBtn}
          >
            {pending ? (
              <>
                <Spinner
                  variant="bars"
                  size={16}
                  className="text-current"
                  aria-hidden
                />
                Starting…
              </>
            ) : (
              "Start Exam"
            )}
          </button>
        </section>
      ) : null}

      {phase === "exam" && currentQuestion ? (
        <div className={styles.examStack}>
          <MockExamQuestionRail
            questions={questions}
            currentIndex={questionIndex}
            currentPart={currentPart}
            answers={answers}
            flags={flags}
            submitting={submittingPart}
            onSelect={goToQuestion}
            onSubmitPart={() => setConfirmPart(currentPart)}
          />
          <QuestionScreen
            question={currentQuestion}
            index={questionIndex}
            total={questions.length}
            answer={answers.get(currentQuestion.id)}
            flagged={flags.has(currentQuestion.id)}
            locked={submittingPart}
            onAnswerChange={updateAnswer}
            onToggleFlag={toggleFlag}
          />
          <div className={styles.navRow}>
            <button
              type="button"
              className={styles.navBtn}
              disabled={
                submittingPart ||
                questionIndex ===
                  questions.findIndex((q) => q.part === currentPart)
              }
              aria-label={
                questionIndex ===
                questions.findIndex((q) => q.part === currentPart)
                  ? "First question in this part"
                  : "Previous question"
              }
              onClick={() => goToQuestion(questionIndex - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className={`${styles.navBtn} ${styles.navBtnNext}`}
              disabled={
                submittingPart ||
                questionIndex ===
                  questions.findLastIndex((q) => q.part === currentPart)
              }
              aria-label={
                questionIndex ===
                questions.findLastIndex((q) => q.part === currentPart)
                  ? "Last question in this part"
                  : "Next question"
              }
              onClick={() => goToQuestion(questionIndex + 1, { scrollToTop: true })}
            >
              Next
            </button>
            {questionIndex ===
            questions.findLastIndex((q) => q.part === currentPart) ? (
              <p className="m-0 w-full font-body text-[12.5px] text-ink/60" role="status">
                Last question in this part. Submit the part when you are ready.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {phase === "break" ? (
        <BreakScreen
          remaining={breakRemaining}
          pending={startingPart2}
          onContinue={continueAfterBreak}
        />
      ) : null}

      {phase === "grading" ? (
        <section
          className={styles.resultCard}
          aria-busy={pending}
          aria-labelledby="mock-grading-title"
        >
          {pending ? (
            <div
              className={styles.resultLoading}
              aria-label="Marking your exam"
            >
              <Spinner variant="bars" size={22} className="text-ink" />
              <p id="mock-grading-title" className={styles.resultBody}>
                Your answers are locked. Written responses are being marked.
              </p>
            </div>
          ) : (
            <>
              <h1 id="mock-grading-title" className={styles.resultTitle}>
                Marking needs attention
              </h1>
              <p className={styles.resultBody}>
                Nothing has been lost. Your submitted answers remain locked.
              </p>
              <button
                type="button"
                onClick={finish}
                className={styles.resultBtnPrimary}
              >
                Retry marking
              </button>
            </>
          )}
        </section>
      ) : null}

      {phase === "results" ? (
        <Results
          title={title}
          score={finalScore ?? 0}
          passed={passed ?? false}
          status={sessionStatus ?? "finalized"}
          breakdown={scoreBreakdown}
          config={mockConfig}
          reviews={reviews}
          reviewIndex={reviewIndex}
          showReview={showReview}
          pending={pending}
          onLoadReview={loadReview}
          onReviewIndexChange={setReviewIndex}
          onCloseReview={() => setShowReview(false)}
          v4App={v4App}
        />
      ) : null}

      {confirmPart ? (
        <PartSubmitDialog
          part={confirmPart}
          answered={answeredInPart}
          total={partQuestions.length}
          flagged={flaggedInPart}
          pending={submittingPart}
          onCancel={() => {
            if (!submittingPart) setConfirmPart(null);
          }}
          onConfirm={() => submitPartNow(confirmPart)}
        />
      ) : null}
    </div>
  );
}

function MockExamQuestionRail({
  questions,
  currentIndex,
  currentPart,
  answers,
  flags,
  onSelect,
  submitting = false,
  onSubmitPart,
  reviewMode = false,
}: {
  questions: Array<{ id: string; part: number | null }>;
  currentIndex: number;
  currentPart: 1 | 2;
  answers: Map<string, Answer>;
  flags: Set<string>;
  onSelect: (index: number) => void;
  submitting?: boolean;
  onSubmitPart?: () => void;
  reviewMode?: boolean;
}) {
  const [viewPart, setViewPart] = useState<1 | 2>(currentPart);

  useEffect(() => {
    setViewPart(currentPart);
  }, [currentPart]);

  const indexed = questions
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => question.part === viewPart);
  const locked = !reviewMode && viewPart !== currentPart;
  const part2Locked = !reviewMode && currentPart === 1;

  return (
    <nav
      id="pmq-mock-question-rail"
      aria-label={reviewMode ? "Review questions" : "Mock exam questions"}
      className={styles.rail}
    >
      <div className={styles.railTop}>
        <div className={styles.railTabs} role="tablist" aria-label="Exam parts">
          {([1, 2] as const).map((part) => {
            const selected = viewPart === part;
            const disabled = part === 2 && part2Locked;
            return (
              <button
                key={part}
                type="button"
                role="tab"
                aria-selected={selected}
                disabled={disabled}
                className={`${styles.railTab} ${selected ? styles.railTabSelected : ""}`}
                onClick={() => setViewPart(part)}
              >
                Part {part}
                {part === 1 && currentPart === 2 && !reviewMode ? (
                  <span className={styles.railTabDone}> · done</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {onSubmitPart ? (
          <button
            type="button"
            className={styles.submitBtn}
            disabled={submitting}
            aria-busy={submitting}
            aria-label={
              submitting
                ? `Submitting part ${currentPart}`
                : `Submit part ${currentPart}`
            }
            onClick={onSubmitPart}
          >
            {submitting ? (
              <>
                <Spinner
                  variant="bars"
                  size={12}
                  className="text-current"
                  aria-hidden
                />
                Submitting…
              </>
            ) : (
              `Submit part ${currentPart}`
            )}
          </button>
        ) : null}
      </div>
      <div className={styles.railGrid}>
        {indexed.map(({ question, index }) => {
          const answered = answers.has(question.id);
          const flagged = flags.has(question.id);
          const current = index === currentIndex;
          return (
            <button
              key={question.id}
              type="button"
              disabled={locked || submitting}
              aria-current={current ? "step" : undefined}
              aria-label={`Question ${index + 1}, ${
                answered ? "answered" : "unanswered"
              }${flagged ? ", flagged" : ""}${locked || submitting ? ", locked" : ""}`}
              onClick={() => onSelect(index)}
              className={`${styles.railCell} ${
                locked || submitting ? styles.railCellLocked : ""
              } ${current ? styles.railCellCurrent : ""} ${
                !(locked || submitting) && flagged
                  ? styles.railCellFlagged
                  : !(locked || submitting) && answered
                    ? styles.railCellAnswered
                    : ""
              }`}
            >
              {index + 1}
              {flagged ? (
                <Flag
                  className={styles.railFlagIcon}
                  strokeWidth={2}
                  fill="currentColor"
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function QuestionScreen({
  question,
  index,
  total,
  answer,
  flagged,
  locked,
  onAnswerChange,
  onToggleFlag,
}: {
  question: PublicMockQuestion;
  index: number;
  total: number;
  answer?: Answer;
  flagged: boolean;
  locked: boolean;
  onAnswerChange: (answer: Answer) => void;
  onToggleFlag: () => void;
}) {
  const text = typeof answer === "string" ? answer : "";
  const dropdowns =
    answer && typeof answer === "object" ? answer : ({} as Record<string, string>);
  return (
    <article className={styles.questionPanel}>
      <div className={styles.questionHeader}>
        <p className={styles.questionMeta}>
          Question {index + 1} of {total} · {question.marks} mark
          {question.marks === 1 ? "" : "s"}
        </p>
        <div className={styles.questionActions}>
          <button
            type="button"
            onClick={onToggleFlag}
            disabled={locked}
            aria-pressed={flagged}
            aria-label={flagged ? "Remove flag" : "Flag question"}
            className={`${styles.flagBtn} ${flagged ? styles.flagBtnOn : ""}`}
          >
            <Flag
              className="size-3.5"
              strokeWidth={2}
              fill={flagged ? "var(--orange)" : "none"}
              color={flagged ? "var(--orange)" : "currentColor"}
              aria-hidden
            />
          </button>
        </div>
      </div>

      {question.question_type !== "select_from_list" ? (
        <h1 className="mb-4 whitespace-pre-line font-body text-[15px] font-medium leading-relaxed text-ink sm:text-[16px]">
          {question.prompt}
        </h1>
      ) : null}

      {question.question_type === "multiple_choice" ? (
        <McqResponseFields
          options={(question.options as string[]) ?? []}
          value={text}
          disabled={locked}
          ariaLabel={`Question ${index + 1}`}
          onChange={onAnswerChange}
        />
      ) : question.question_type === "select_from_list" ? (
        <InlineDropdownResponseFields
          prompt={question.prompt}
          options={(question.options as Record<string, string[]>) ?? {}}
          values={dropdowns}
          disabled={locked}
          quiet
          onChange={(key, value) =>
            onAnswerChange({ ...dropdowns, [key]: value })
          }
        />
      ) : (
        <div>
          <label htmlFor={`written-${question.id}`} className="sr-only">
            Your written answer
          </label>
          <textarea
            id={`written-${question.id}`}
            value={text}
            onChange={(event) => onAnswerChange(event.target.value)}
            rows={question.question_type === "long_answer" ? 10 : 5}
            className={styles.answerField}
            placeholder="Type your answer here…"
            disabled={locked}
          />
          <p className={styles.answerHint}>
            {text.trim().split(/\s+/).filter(Boolean).length} words · Saved
            automatically
          </p>
        </div>
      )}
    </article>
  );
}

function PartSubmitDialog({
  part,
  answered,
  total,
  flagged,
  pending,
  onCancel,
  onConfirm,
}: {
  part: 1 | 2;
  answered: number;
  total: number;
  flagged: number;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const unanswered = total - answered;
  return (
    <div
      className={styles.dialogScrim}
      role="presentation"
      onMouseDown={(event) => {
        if (pending) return;
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-part-title"
        className={styles.dialogCard}
      >
        <h2 id="submit-part-title" className={styles.dialogTitle}>
          Submit Part {part}?
        </h2>
        <p className={styles.dialogBody}>
          Once submitted, your answers can&apos;t be changed.
        </p>
        {unanswered > 0 ? (
          <p className={styles.dialogWarn}>
            Unanswered questions will receive zero marks.
          </p>
        ) : null}
        <dl className={styles.dialogStats}>
          <div>
            <dt>Answered</dt>
            <dd>{answered}</dd>
          </div>
          <div>
            <dt>Unanswered</dt>
            <dd>{unanswered}</dd>
          </div>
          <div>
            <dt>Flagged</dt>
            <dd>{flagged}</dd>
          </div>
        </dl>
        <div className={styles.dialogActions}>
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className={styles.dialogBtnSecondary}
          >
            Go back
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            aria-busy={pending}
            aria-label={
              pending ? `Submitting Part ${part}` : `Submit Part ${part}`
            }
            className={styles.dialogBtnPrimary}
          >
            {pending ? (
              <>
                <Spinner
                  variant="bars"
                  size={14}
                  className="text-current"
                  aria-hidden
                />
                Submitting…
              </>
            ) : (
              `Submit Part ${part}`
            )}
          </button>
        </div>
      </section>
    </div>
  );
}

function BreakScreen({
  remaining,
  pending,
  onContinue,
}: {
  remaining: number;
  pending: boolean;
  onContinue: () => void;
}) {
  return (
    <section
      className={styles.breakCard}
      aria-labelledby="mock-break-title"
    >
      <h1 id="mock-break-title" className={styles.breakTitle}>
        Optional break
      </h1>
      <p className={styles.breakBody}>
        Part 1 has been locked. Begin Part 2 at any time during the break, or
        wait for it to start automatically.
      </p>
      <p
        className={styles.breakTimer}
        aria-label={`Break time remaining ${formatExamTime(remaining)}`}
      >
        {formatExamTime(remaining)}
      </p>
      <button
        type="button"
        onClick={onContinue}
        disabled={pending}
        aria-busy={pending}
        aria-label={pending ? "Starting Part 2" : "Start Part 2"}
        className={styles.breakBtn}
      >
        {pending ? (
          <>
            <Spinner
              variant="bars"
              size={16}
              className="text-current"
              aria-hidden
            />
            Starting…
          </>
        ) : (
          "Start Part 2"
        )}
      </button>
    </section>
  );
}

function formatPartBreakdownLine(
  part: 1 | 2,
  stats: { earned: number; available: number; answered: number } | undefined,
  partQuestions: number,
): string {
  if (!stats || stats.answered === 0) {
    return `Part ${part}: not attempted`;
  }
  return `Part ${part}: ${stats.earned} / ${stats.available} (${stats.answered} of ${partQuestions} answered)`;
}

function Results({
  title,
  score,
  passed,
  status,
  breakdown,
  config,
  reviews,
  reviewIndex,
  showReview,
  pending,
  onLoadReview,
  onReviewIndexChange,
  onCloseReview,
  v4App = false,
}: {
  title: string;
  score: number;
  passed: boolean;
  status: ExamSessionStatus;
  breakdown: MockScoreBreakdown | null;
  config: MockExamConfig;
  reviews: MockExamReview[] | null;
  reviewIndex: number;
  showReview: boolean;
  pending: boolean;
  onLoadReview: () => void;
  onReviewIndexChange: (index: number) => void;
  onCloseReview: () => void;
  v4App?: boolean;
}) {
  const router = useRouter();
  const [overviewPending, startOverview] = useTransition();
  const percentage = Math.round((score / config.total_marks) * 100);
  const current = reviews?.[reviewIndex];
  const reviewQuestions =
    reviews?.map((review) => ({
      id: review.questionId,
      part: review.part,
    })) ?? [];
  const reviewAnswers = new Map(
    (reviews ?? []).flatMap((review) =>
      review.submittedAnswer == null
        ? []
        : [[review.questionId, review.submittedAnswer]],
    ),
  );
  const incomplete = status === "expired" || status === "abandoned";
  const unanswered =
    v4App &&
    reviews != null &&
    paperHasNoAnswers(reviews.map((review) => review.submittedAnswer));
  const [reviewFilter, setReviewFilter] = useState<"all" | "wrong" | "blank">(
    "all",
  );
  const filteredReviews = (reviews ?? []).filter((review) => {
    if (reviewFilter === "wrong") {
      return review.submittedAnswer != null && review.score < review.marks;
    }
    if (reviewFilter === "blank") return review.submittedAnswer == null;
    return true;
  });
  const headerMeta =
    status === "expired"
      ? "Incomplete · time expired"
      : status === "abandoned"
        ? "Incomplete · ended early"
        : "Final result · attempt complete";
  const breakdownLine =
    incomplete && breakdown
      ? [
          formatPartBreakdownLine(1, breakdown.partOne, 20),
          formatPartBreakdownLine(2, breakdown.partTwo, 20),
        ].join(" · ")
      : null;

  const railReviews = v4App && reviews ? filteredReviews : (reviews ?? []);
  const railQuestions = railReviews.map((review) => ({
    id: review.questionId,
    part: review.part,
  }));
  const railIndex = Math.max(
    0,
    railReviews.findIndex((review) => review.questionId === current?.questionId),
  );

  return (
    <div className={styles.resultWrap}>
      <section
        className={styles.resultCard}
        aria-labelledby="mock-result-title"
      >
        <h1 id="mock-result-title" className={styles.resultTitle}>
          {title}
        </h1>
        {unanswered ? (
          <p className={styles.resultMeta}>
            You didn&apos;t answer any questions in this paper
          </p>
        ) : (
          <>
        <p className={styles.resultMeta}>{headerMeta}</p>
        <p className={styles.resultScore}>
          {score} / {config.total_marks}
          <span className={styles.resultPctSep} aria-hidden>
            ·
          </span>
          <span className={styles.resultPct}>{percentage}%</span>
        </p>
        {breakdownLine ? (
          <p className={styles.resultMeta}>{breakdownLine}</p>
        ) : null}
        {breakdown && breakdown.ungradedWritten > 0 ? (
          <p className={styles.resultMeta}>
            {breakdown.ungradedWritten} written answer
            {breakdown.ungradedWritten === 1 ? "" : "s"} couldn&apos;t be marked
            and scored 0.
          </p>
        ) : null}
        <p
          className={`${styles.resultVerdict} ${
            incomplete
              ? styles.resultVerdictRefer
              : passed
                ? styles.resultVerdictPass
                : styles.resultVerdictRefer
          }`}
        >
          {incomplete
            ? "Not assessed - this sitting wasn't completed."
            : passed
              ? "Pass - well done."
              : "Refer - keep going."}
        </p>
        {!incomplete ? (
          <p className={styles.resultMeta}>
            Measured against our practice threshold. The real exam&apos;s pass
            mark varies by paper.
          </p>
        ) : null}
          </>
        )}
        <button
          type="button"
          onClick={showReview ? onCloseReview : onLoadReview}
          disabled={pending}
          aria-busy={pending}
          aria-label={
            pending
              ? "Loading review"
              : showReview
                ? "Hide answer review"
                : "Review answers"
          }
          className={styles.resultBtnSecondary}
        >
          {pending ? (
            <>
              <Spinner
                variant="bars"
                size={14}
                className="text-current"
                aria-hidden
              />
              Loading…
            </>
          ) : showReview ? (
            "Hide answer review"
          ) : (
            "Review answers"
          )}
        </button>
      </section>

      {showReview && reviews && current ? (
        <section className={styles.reviewStack} aria-label="Answer review">
          {v4App ? (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["all", "All"],
                  ["wrong", "Wrong"],
                  ["blank", "Not answered"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={reviewFilter === id}
                  className={styles.resultBtnSecondary}
                  onClick={() => {
                    setReviewFilter(id);
                    const next = reviews.filter((review) => {
                      if (id === "wrong") {
                        return (
                          review.submittedAnswer != null &&
                          review.score < review.marks
                        );
                      }
                      if (id === "blank") return review.submittedAnswer == null;
                      return true;
                    });
                    const still = next.some(
                      (review) => review.questionId === current.questionId,
                    );
                    if (!still && next[0]) {
                      const absolute = reviews.findIndex(
                        (review) => review.questionId === next[0].questionId,
                      );
                      if (absolute >= 0) onReviewIndexChange(absolute);
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          <MockExamQuestionRail
            questions={v4App ? railQuestions : reviewQuestions}
            currentIndex={v4App ? railIndex : reviewIndex}
            currentPart={current.part === 2 ? 2 : 1}
            answers={reviewAnswers}
            flags={new Set()}
            onSelect={(index) => {
              if (!v4App) {
                onReviewIndexChange(index);
                return;
              }
              const target = railReviews[index];
              if (!target) return;
              const absolute = reviews.findIndex(
                (review) => review.questionId === target.questionId,
              );
              if (absolute >= 0) onReviewIndexChange(absolute);
            }}
            reviewMode
          />
          <article className={styles.reviewCard}>
            <p className={styles.reviewMeta}>
              Part {current.part} · Question {reviewIndex + 1} · {current.score}/
              {current.marks}
            </p>
            <h2 className={styles.reviewPrompt}>{current.prompt}</h2>
            <ReviewAnswer
              label="Your answer"
              answer={current.submittedAnswer}
              options={current.options}
            />
            <ReviewAnswer
              label={
                current.questionType === "short_answer" ||
                current.questionType === "long_answer"
                  ? "Model answer"
                  : "Correct answer"
              }
              answer={current.modelAnswer ?? current.correctAnswer}
              options={current.options}
              positive
            />
            {current.markingGuide ? (
              <div className={styles.reviewNote}>
                <h3 className={styles.reviewNoteTitle}>Answer guidelines</h3>
                <p className={styles.reviewNoteBody}>{current.markingGuide}</p>
              </div>
            ) : null}
            {current.feedback ? (
              <div className={styles.reviewNote}>
                <h3 className={styles.reviewNoteTitle}>Marker feedback</h3>
                <p className={styles.reviewNoteBody}>{current.feedback}</p>
              </div>
            ) : null}
            {v4App && current.explanation?.trim() ? (
              <div className={styles.reviewNote}>
                <h3 className={styles.reviewNoteTitle}>Explanation</h3>
                <p className={styles.reviewNoteBody}>{current.explanation}</p>
              </div>
            ) : null}
            {current.score < current.marks ? (
              <SlyPageHelpButton
                task="why_wrong"
                stage="mock_review"
                stageLabel="Mock review"
                loNumber={
                  loNumberFromLabel(current.learningObjective) ?? undefined
                }
                questionId={current.questionId}
                questionType={current.questionType}
                learnerAnswer={formatLearnerAnswer(current.submittedAnswer)}
                detailLabel={`Question ${reviewIndex + 1}`}
                answeredIds={reviews.map((review) => review.questionId)}
              />
            ) : null}
          </article>
        </section>
      ) : null}

      {v4App && reviews && !unanswered ? (
        <V4PmqMockExtras
          reviews={reviews.map((review, index) => ({
            questionId: review.questionId,
            score: review.score,
            marks: review.marks,
            questionType: review.questionType,
            explanation: review.explanation,
            paperNumber: index + 1,
          }))}
        />
      ) : null}

      <div className={styles.resultFooter}>
        <button
          type="button"
          disabled={overviewPending}
          aria-busy={overviewPending}
          aria-label={
            overviewPending
              ? "Opening course overview"
              : "Back to course overview"
          }
          className={styles.resultBack}
          onClick={() => {
            startOverview(() => {
              router.push(`/courses/${PMQ_SLUG}`);
            });
          }}
        >
          {overviewPending ? (
            <Spinner variant="ring" size={14} className="text-orange" aria-hidden />
          ) : unanswered ? (
            "Back"
          ) : (
            "← Back to course overview"
          )}
        </button>
      </div>
    </div>
  );
}

function ReviewAnswer({
  label,
  answer,
  options,
  positive = false,
}: {
  label: string;
  answer: string | Record<string, string> | null;
  options: string[] | Record<string, string[]> | null;
  positive?: boolean;
}) {
  let display = "Not answered";
  if (typeof answer === "string") {
    if (Array.isArray(options) && /^[A-Z]$/.test(answer)) {
      const index = answer.charCodeAt(0) - 65;
      display = `${answer}) ${options[index] ?? answer}`;
    } else {
      display = answer;
    }
  } else if (answer) {
    display = Object.entries(answer)
      .map(([key, value]) => `${key.toUpperCase()}: ${value}`)
      .join("\n");
  }
  return (
    <div className={styles.reviewNote}>
      <h3
        className={`${styles.reviewNoteTitle} ${
          positive ? styles.reviewNoteTitlePositive : ""
        }`}
      >
        {label}
      </h3>
      <p className={styles.reviewNoteBody}>{display}</p>
    </div>
  );
}

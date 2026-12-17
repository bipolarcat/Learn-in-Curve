/**
 * Page-aware Sly (LIC-247).
 *
 * Buttons sit in the lesson. Desktop opens the docked panel on that task.
 * Phone opens Sly full screen and restores the scroll captured at open.
 * Starter never sees them. Pro sees them only on a Sly trial. Timed mocks
 * hide them. Trial is LIC-243: callers pass false until that ships.
 */

export const SLY_DOCK_WIDTH_PX = 380;

export const SLY_PAGE_HELP_QUESTION_TYPES = [
  "multiple_choice",
  "select_from_list",
  "short_answer",
  "long_answer",
  "single",
  "multi_select",
] as const;

export type SlyPageHelpQuestionType =
  (typeof SLY_PAGE_HELP_QUESTION_TYPES)[number];

export type SlyPageTask = "ask" | "why_wrong" | "test_traps";

export type SlyPageHelpTier = "starter" | "pro" | "ai_pro";

export type SlyPageHelpPayload = {
  task: SlyPageTask;
  courseKey: "pmq" | "pfq";
  stage: string;
  stageLabel: string;
  loNumber: number;
  slideId?: string;
  questionId?: string;
  questionLabel?: string;
  questionType?: string;
  learnerAnswer?: string;
};

const TASKS = new Set<SlyPageTask>(["ask", "why_wrong", "test_traps"]);

export function showSlyPageHelp(input: {
  v4Sly: boolean;
  tier: SlyPageHelpTier | null;
  /** ai_pro bundle, sly_solo, or legacy ai_tutor. */
  slyEntitled: boolean;
  /** Pro trial of full Sly. False until LIC-243. */
  trial: boolean;
  inTimedMock: boolean;
}): boolean {
  if (!input.v4Sly || input.inTimedMock) return false;
  if (input.tier === "starter" && !input.slyEntitled) return false;
  if (input.tier === "ai_pro" || input.slyEntitled) return true;
  if (input.trial && input.tier === "pro") return true;
  return false;
}

export function whyWrongSupportsQuestionType(type: string): boolean {
  return (SLY_PAGE_HELP_QUESTION_TYPES as readonly string[]).includes(type);
}

/** Chip: LO, stage, and the question or slide when there is one. */
export function slyContextChip(input: {
  loNumber: number;
  stageLabel: string;
  detail?: string | null;
}): string {
  const lo =
    Number.isInteger(input.loNumber) && input.loNumber >= 1
      ? `LO ${input.loNumber}`
      : "LO";
  const stage = input.stageLabel.replace(/\s+/g, " ").trim();
  const detail = (input.detail ?? "").replace(/\s+/g, " ").trim();
  const parts = [lo];
  if (stage) parts.push(stage);
  if (detail) parts.push(detail);
  return parts.join(" · ");
}

export function slyPageHelpKickoff(task: SlyPageTask): string {
  if (task === "why_wrong") return "Why was I wrong?";
  if (task === "test_traps") return "Test the traps";
  return "Ask Sly";
}

/** Offset captured when the phone sheet opened. Close scrolls back here. */
export function slyPhoneCloseScroll(capturedAtOpen: number): number {
  if (!Number.isFinite(capturedAtOpen) || capturedAtOpen < 0) return 0;
  return Math.round(capturedAtOpen);
}

export function formatLearnerAnswer(answer: unknown): string {
  if (typeof answer === "string") {
    return answer.replace(/\s+/g, " ").trim().slice(0, 500);
  }
  if (!answer || typeof answer !== "object" || Array.isArray(answer)) {
    return "";
  }
  const parts: string[] = [];
  for (const [key, value] of Object.entries(answer)) {
    if (typeof value !== "string") continue;
    const text = value.replace(/\s+/g, " ").trim();
    if (!text) continue;
    parts.push(`${key}: ${text}`);
  }
  return parts.join("; ").slice(0, 500);
}

function clip(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  return text.slice(0, max);
}

function pageLo(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < 1 || value > 99) return null;
  return value;
}

export function parsePageHelp(value: unknown): SlyPageHelpPayload | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const task = raw.task;
  if (typeof task !== "string" || !TASKS.has(task as SlyPageTask)) return null;
  const courseKey =
    raw.courseKey === "pfq" ? "pfq" : raw.courseKey === "pmq" ? "pmq" : null;
  if (!courseKey) return null;
  const loNumber = pageLo(raw.loNumber);
  if (loNumber == null) return null;
  const stage = clip(raw.stage, 40);
  const stageLabel = clip(raw.stageLabel, 40);
  if (!stage || !stageLabel) return null;
  return {
    task: task as SlyPageTask,
    courseKey,
    stage,
    stageLabel,
    loNumber,
    slideId: clip(raw.slideId, 80),
    questionId: clip(raw.questionId, 80),
    questionLabel: clip(raw.questionLabel, 80),
    questionType: clip(raw.questionType, 40),
    learnerAnswer: clip(raw.learnerAnswer, 500),
  };
}

function taskRule(page: SlyPageHelpPayload): string {
  const pfq =
    page.courseKey === "pfq"
      ? "This page is PFQ. Use only the LIC question and LIC explanation in this page task. Do not use another course's notes. "
      : "";
  if (page.task === "why_wrong") {
    return (
      pfq +
      "Explain the misconception in one or two sentences. Then ask exactly one follow-up question. " +
      "On PMQ, the follow-up is a question card whose id is in this pack. " +
      "On PFQ, ask them to say the right idea in their own words if no pack id fits. " +
      "Do not give the follow-up answer."
    );
  }
  if (page.task === "test_traps") {
    return (
      pfq +
      "Walk one misconception. Name the myth, ask the learner to say the reality, then wait. One trap only."
    );
  }
  return (
    pfq +
    "The learner asked for help on this slide. One short step from this LO. Do not start a quiz unless they ask."
  );
}

/** Extra system-prompt block for the turn the button opened. */
export function pageHelpInstruction(input: {
  page: SlyPageHelpPayload;
  questionPrompt?: string | null;
  explanation?: string | null;
}): string {
  const page = input.page;
  const lines = [
    "Page task (this turn only):",
    `Course: ${page.courseKey === "pfq" ? "PFQ" : "PMQ"}`,
    `LO: ${page.loNumber}`,
    `Stage: ${page.stageLabel}`,
  ];
  if (page.slideId) lines.push(`Slide: ${page.slideId}`);
  if (page.questionId) lines.push(`Question id: ${page.questionId}`);
  if (page.questionLabel) lines.push(`Question: ${page.questionLabel}`);
  if (page.questionType) lines.push(`Question type: ${page.questionType}`);
  if (page.learnerAnswer) lines.push(`Learner answer: ${page.learnerAnswer}`);
  const prompt = clip(input.questionPrompt, 1200);
  const explanation = clip(input.explanation, 1200);
  if (prompt) lines.push(`LIC question: ${prompt}`);
  if (explanation) lines.push(`LIC explanation: ${explanation}`);
  lines.push("");
  lines.push(taskRule(page));
  return lines.join("\n");
}

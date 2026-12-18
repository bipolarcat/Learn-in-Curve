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
  /** Question ids already answered in this drill, mock, or practice set. */
  answeredIds?: string[];
};

/** One bank row the why-wrong follow-up may use. */
export type WhyWrongCandidate = {
  id: string;
  /**
   * Sub-outcome when the bank tags exactly one (PMQ `1b`, PFQ `4.10`).
   * Empty when the row is only tagged at LO level.
   */
  subOutcome?: string | null;
  /**
   * PMQ bank type. When set, only `multiple_choice` can be the card.
   * PFQ rows omit this.
   */
  questionType?: string | null;
};

/** A why-wrong card can show a multiple-choice row. PFQ rows omit the type. */
export function whyWrongFollowUpTypeOk(
  questionType: string | null | undefined,
): boolean {
  const type = questionType?.trim();
  if (!type) return true;
  return type === "multiple_choice";
}

const ANSWERED_ID_CAP = 80;
const SINGLE_SUB = /^(\d{1,2})([a-z])$/i;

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

function answeredIdList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (ids.length >= ANSWERED_ID_CAP) break;
    const text = clip(item, 80);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    ids.push(text);
  }
  return ids.length ? ids : undefined;
}

/**
 * A learning-objective label is one sub-outcome only when it is a single
 * code such as `1b`. `LO1` and `1a, 1b` are not.
 */
export function singleSubOutcome(label: string | null | undefined): string | null {
  if (typeof label !== "string") return null;
  const match = label.trim().match(SINGLE_SUB);
  if (!match) return null;
  const lo = Number(match[1]);
  if (!Number.isInteger(lo) || lo < 1 || lo > 24) return null;
  return `${lo}${match[2].toLowerCase()}`;
}

/**
 * Follow-up for "Why was I wrong?" (LIC-264).
 * Never the missed question, and never one already answered in this set.
 * Prefer the same sub-outcome when the missed row is tagged with one.
 * A dropdown or written PMQ row is never the card.
 * Null when nothing else is left: ask in words, do not show a card.
 */
export function pickWhyWrongFollowUp(input: {
  missedId: string;
  answeredIds?: readonly string[];
  candidates: readonly WhyWrongCandidate[];
}): string | null {
  const blocked = new Set<string>();
  const missed = input.missedId.trim();
  if (missed) blocked.add(missed);
  for (const id of input.answeredIds ?? []) {
    const text = id.trim();
    if (text) blocked.add(text);
  }

  const open: WhyWrongCandidate[] = [];
  const seen = new Set<string>();
  for (const row of input.candidates) {
    const id = row.id.trim();
    if (!id || blocked.has(id) || seen.has(id)) continue;
    if (!whyWrongFollowUpTypeOk(row.questionType)) continue;
    seen.add(id);
    open.push(row);
  }
  if (!open.length) return null;

  const missedRow = input.candidates.find((row) => row.id.trim() === missed);
  const prefer = (missedRow?.subOutcome ?? "").trim().toLowerCase();
  if (prefer) {
    const same = open.find(
      (row) => (row.subOutcome ?? "").trim().toLowerCase() === prefer,
    );
    if (same) return same.id;
  }
  return open[0].id;
}

function jsonObjectEnd(text: string, start: number): number | null {
  if (text[start] !== "{") return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\") {
        escape = true;
        continue;
      }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return null;
}

/**
 * If the model still names the missed question (or another blocked id),
 * swap that card for the chosen follow-up. With no follow-up, drop the card.
 */
export function guardWhyWrongModelText(
  text: string,
  input: {
    missedId: string;
    followUpId: string | null;
    blockedIds?: readonly string[];
  } | null,
): string {
  if (!input) return text;
  const blocked = new Set<string>();
  const missed = input.missedId.trim();
  if (missed) blocked.add(missed);
  for (const id of input.blockedIds ?? []) {
    const value = id.trim();
    if (value) blocked.add(value);
  }
  if (!blocked.size) return text;

  const followUpRaw = input.followUpId?.trim() || null;
  const followUp =
    followUpRaw && !blocked.has(followUpRaw) ? followUpRaw : null;
  let out = "";
  let removed = false;
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "{") {
      out += text[i];
      i += 1;
      continue;
    }
    const end = jsonObjectEnd(text, i);
    if (end == null) {
      out += text.slice(i);
      break;
    }
    const slice = text.slice(i, end);
    let next = slice;
    try {
      const parsed = JSON.parse(slice) as {
        card?: unknown;
        question_id?: unknown;
      };
      if (
        parsed &&
        parsed.card === "question" &&
        typeof parsed.question_id === "string" &&
        blocked.has(parsed.question_id)
      ) {
        removed = true;
        next = followUp
          ? JSON.stringify({ card: "question", question_id: followUp })
          : "";
      }
    } catch {
      next = slice;
    }
    out += next;
    i = end;
  }
  if (!removed) return out;
  return out.replace(/```(?:json)?[ \t]*\n?\s*```/gi, "").replace(/\n{3,}/g, "\n\n");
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
    answeredIds: answeredIdList(raw.answeredIds),
  };
}

function taskRule(
  page: SlyPageHelpPayload,
  followUpQuestionId: string | null | undefined,
): string {
  const pfq =
    page.courseKey === "pfq"
      ? "This page is PFQ. Use only the LIC question and LIC explanation in this page task. Do not use another course's notes. "
      : "";
  if (page.task === "why_wrong") {
    const followUp = followUpQuestionId?.trim() || null;
    const card =
      followUpQuestionId === undefined
        ? "On PMQ, the follow-up is a question card whose id is in this pack, and it must not be the missed question. On PFQ, ask them to say the right idea in their own words if no pack id fits. "
        : followUp
          ? `The follow-up is a question card whose id is ${followUp}. `
          : "No other question is left for this LO. Ask a short open check question in words. Do not write a question card. ";
    return (
      pfq +
      "Ask one follow-up that is a different question from the one the learner missed. " +
      "Explain the misconception in one or two sentences. Then ask exactly one follow-up question. " +
      card +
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
  /** Chosen bank id, null when the follow-up must be words, omitted when not picked yet. */
  followUpQuestionId?: string | null;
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
  if (page.task === "why_wrong" && page.questionId) {
    lines.push(
      `Missed question id (do not ask this again): ${page.questionId}`,
    );
  }
  lines.push("");
  lines.push(taskRule(page, input.followUpQuestionId));
  return lines.join("\n");
}

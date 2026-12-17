/**
 * Context pack for one LO (LIC-245).
 *
 * Only Learn in Curve fields for the LO in hand are copied. Source notes,
 * Body of Knowledge cites, and any other LO are dropped.
 */

import type { MasteryBand } from "@/lib/sly/mastery";

export type LicLoContent = {
  loNumber: number;
  title: string;
  learningOutcomes: string[];
  definitions: { term: string; definition: string }[];
  misconceptions: { myth: string; reality: string }[];
  recap: string[];
  examTips: string[];
};

export type ContextPackMastery = {
  loNumber: number;
  score: number;
  band: MasteryBand;
  itemCount: number;
};

export type ContextPack = {
  loNumber: number;
  title: string;
  learningOutcomes: string[];
  definitions: { term: string; definition: string }[];
  misconceptions: { myth: string; reality: string }[];
  recap: string[];
  examTips: string[];
  questionIds: string[];
  mastery: {
    score: number;
    band: MasteryBand;
    itemCount: number;
  } | null;
  /** No mastery rows yet: the pack points at LO 1, never LO 0. */
  freshLearner?: boolean;
};

const MIN_COURSE_LO = 1;
const MAX_COURSE_LO = 24;

/** PMQ and PFQ learning objectives are numbered from 1. Never 0, never above 24. */
export function courseLoNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < MIN_COURSE_LO || value > MAX_COURSE_LO) return null;
  return value;
}

/**
 * LO the coach may talk about. A learner with no mastery rows starts at
 * LO 1. Any other number outside 1 to 24 is also LO 1.
 */
export function resolveCoachLoNumber(input: {
  requestedLo: number;
  hasMasteryRows: boolean;
}): number {
  if (!input.hasMasteryRows) return MIN_COURSE_LO;
  return courseLoNumber(input.requestedLo) ?? MIN_COURSE_LO;
}

export type LicLoLibrary = Record<number, LicLoContent>;

/** The one LO the pack is allowed to carry. */
export function selectLicLo(
  library: LicLoLibrary,
  loNumber: number,
): LicLoContent | null {
  if (courseLoNumber(loNumber) == null) return null;
  const lo = library[loNumber];
  if (!lo || lo.loNumber !== loNumber) return null;
  if (courseLoNumber(lo.loNumber) == null) return null;
  return lo;
}

function asStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function asPairs(
  value: unknown,
  left: string,
  right: string,
): { [key: string]: string }[] {
  if (!Array.isArray(value)) return [];
  const pairs: { [key: string]: string }[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const a = record[left];
    const b = record[right];
    if (typeof a !== "string" || typeof b !== "string") continue;
    pairs.push({ [left]: a, [right]: b });
  }
  return pairs;
}

/**
 * Copy only the LIC fields for this LO. Extra keys on the source object
 * (BoK cites, other notes) are ignored.
 */
export function licLoFromUnknown(source: unknown): LicLoContent | null {
  if (!source || typeof source !== "object") return null;
  const record = source as Record<string, unknown>;
  const loNumber = courseLoNumber(record.loNumber ?? record.lo_number);
  if (loNumber == null) return null;

  const definitions = asPairs(
    record.definitions ?? record.key_definitions,
    "term",
    "definition",
  ) as { term: string; definition: string }[];
  const misconceptions = asPairs(
    record.misconceptions,
    "myth",
    "reality",
  ) as { myth: string; reality: string }[];

  const tipsSource =
    record.examTips ??
    (record.exam_technique &&
    typeof record.exam_technique === "object" &&
    Array.isArray((record.exam_technique as { tips?: unknown }).tips)
      ? (record.exam_technique as { tips: unknown }).tips
      : []);

  return {
    loNumber,
    title: typeof record.title === "string" ? record.title : "",
    learningOutcomes: asStrings(
      record.learningOutcomes ?? record.learning_outcomes,
    ),
    definitions,
    misconceptions,
    recap: asStrings(record.recap ?? record.quick_recap),
    examTips: asStrings(tipsSource),
  };
}

export function buildContextPack(input: {
  lo: LicLoContent | null;
  mastery?: ContextPackMastery | null;
  questionIds?: string[];
  freshLearner?: boolean;
}): ContextPack {
  const questionIds = (input.questionIds ?? []).filter(
    (id) => typeof id === "string" && id.length > 0,
  );
  const loNumber = input.lo ? courseLoNumber(input.lo.loNumber) : null;
  const lo = input.lo && loNumber != null ? input.lo : null;
  const freshLearner = input.freshLearner === true;

  if (!lo || loNumber == null) {
    return {
      loNumber: 1,
      title: "",
      learningOutcomes: [],
      definitions: [],
      misconceptions: [],
      recap: [],
      examTips: [],
      questionIds,
      mastery: null,
      freshLearner,
    };
  }

  const mastery =
    !freshLearner &&
    input.mastery &&
    input.mastery.loNumber === lo.loNumber
      ? {
          score: input.mastery.score,
          band: input.mastery.band,
          itemCount: input.mastery.itemCount,
        }
      : null;

  return {
    loNumber: lo.loNumber,
    title: lo.title,
    learningOutcomes: [...lo.learningOutcomes],
    definitions: lo.definitions.map((item) => ({ ...item })),
    misconceptions: lo.misconceptions.map((item) => ({ ...item })),
    recap: [...lo.recap],
    examTips: [...lo.examTips],
    questionIds,
    mastery,
    freshLearner,
  };
}

/** Plain text for the model. Only pack fields, in a fixed order. */
export function serializeContextPack(pack: ContextPack): string {
  const loNumber = courseLoNumber(pack.loNumber);
  const lines: string[] = [];
  if (loNumber && pack.title) {
    lines.push(`LO ${loNumber}: ${pack.title}`);
  }

  if (pack.freshLearner) {
    const start = loNumber ?? 1;
    const named = pack.title ? `LO ${start}: ${pack.title}` : `LO ${start}`;
    lines.push(`Fresh learner: no mastery rows yet. Start at ${named}.`);
  } else if (pack.mastery && loNumber) {
    lines.push(
      `Mastery: ${pack.mastery.band}, score ${pack.mastery.score}, items ${pack.mastery.itemCount}.`,
    );
  } else if (loNumber) {
    lines.push("Mastery: no scored items for this LO yet.");
  }

  if (pack.learningOutcomes.length) {
    lines.push("Learning outcomes:");
    for (const outcome of pack.learningOutcomes) lines.push(`- ${outcome}`);
  }

  if (pack.definitions.length) {
    lines.push("Definitions:");
    for (const item of pack.definitions) {
      lines.push(`- ${item.term}: ${item.definition}`);
    }
  }

  if (pack.misconceptions.length) {
    lines.push("Misconceptions:");
    for (const item of pack.misconceptions) {
      lines.push(`- Myth: ${item.myth} Reality: ${item.reality}`);
    }
  }

  if (pack.recap.length) {
    lines.push("Recap:");
    for (const item of pack.recap) lines.push(`- ${item}`);
  }

  if (pack.examTips.length) {
    lines.push("Exam tips:");
    for (const tip of pack.examTips) lines.push(`- ${tip}`);
  }

  if (pack.questionIds.length) {
    lines.push("Question ids for this LO (use these in question cards only):");
    for (const id of pack.questionIds) lines.push(`- ${id}`);
  } else {
    lines.push(
      "Question ids for this LO: none. Do not invent a question card.",
    );
  }

  return lines.join("\n");
}

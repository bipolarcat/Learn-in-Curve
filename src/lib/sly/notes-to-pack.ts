/**
 * Turn course notes into the one LO the context pack is allowed to carry.
 * Body of Knowledge quotes (`apm_definition`, `source_ref`) are dropped.
 * Plain-English definitions are used only when a LIC `definition` is absent.
 */

import {
  licLoFromUnknown,
  type LicLoContent,
} from "@/lib/sly/context-pack";

function definitionText(item: Record<string, unknown>): string {
  if (typeof item.definition === "string" && item.definition.trim()) {
    return item.definition;
  }
  if (typeof item.plain_english === "string") return item.plain_english;
  return "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function notesToLicLo(source: unknown): LicLoContent | null {
  const raw = asRecord(source);
  if (!raw) return null;

  const definitions = Array.isArray(raw.key_definitions)
    ? raw.key_definitions
    : Array.isArray(raw.definitions)
      ? raw.definitions
      : [];
  const keyDefinitions = definitions.map((item) => {
    const record = asRecord(item);
    if (!record) return { term: "", definition: "" };
    return {
      term: typeof record.term === "string" ? record.term : "",
      definition: definitionText(record),
    };
  });

  const myths = Array.isArray(raw.misconceptions) ? raw.misconceptions : [];
  const misconceptions = myths.map((item) => {
    const record = asRecord(item);
    if (!record) return { myth: "", reality: "" };
    const myth =
      typeof record.myth === "string"
        ? record.myth
        : typeof record.wrong === "string"
          ? record.wrong
          : "";
    const reality =
      typeof record.reality === "string"
        ? record.reality
        : typeof record.right === "string"
          ? record.right
          : "";
    return { myth, reality };
  });

  const tips: string[] = [];
  const technique = asRecord(raw.exam_technique);
  if (technique && Array.isArray(technique.tips)) {
    for (const tip of technique.tips) {
      if (typeof tip === "string") tips.push(tip);
    }
  }
  if (Array.isArray(raw.memory_aids)) {
    for (const aid of raw.memory_aids) {
      const record = asRecord(aid);
      if (record && typeof record.expansion === "string") {
        tips.push(record.expansion);
      }
    }
  }
  if (Array.isArray(raw.examTips)) {
    for (const tip of raw.examTips) {
      if (typeof tip === "string") tips.push(tip);
    }
  }

  const recap = Array.isArray(raw.quick_recap)
    ? raw.quick_recap
    : Array.isArray(raw.recap)
      ? raw.recap
      : Array.isArray(raw.progress_checkpoint)
        ? raw.progress_checkpoint
        : [];

  return licLoFromUnknown({
    lo_number: raw.lo_number ?? raw.loNumber ?? raw.objective_number,
    title: raw.title,
    learning_outcomes: raw.learning_outcomes ?? raw.learningOutcomes,
    key_definitions: keyDefinitions,
    misconceptions,
    quick_recap: recap,
    exam_technique: { tips },
  });
}

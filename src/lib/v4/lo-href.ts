import { pmqLoHref, pmqMockHref } from "@/lib/pmq/constants";
import { LO_STAGE_ORDER } from "@/lib/pmq/lo-stages";
import {
  PFQ_LEARN_HREF,
  PFQ_MOCK_HREF,
  PFQ_PRICING_HREF,
} from "@/lib/pfq/constants";
import { PFQ_STAGE_ORDER } from "@/lib/pfq/lesson-stages";
import { PMQ_PRICING_HREF } from "@/lib/pmq/pro-intent";
import type { SlyPlanCourse } from "@/lib/v4/sly-plan";

export function v4LoHref(
  course: SlyPlanCourse,
  loNumber: number,
  stageIndex: number,
): string {
  if (course === "pfq") {
    const stage = PFQ_STAGE_ORDER[stageIndex] ?? PFQ_STAGE_ORDER[0];
    return `${PFQ_LEARN_HREF}/${loNumber}?stage=${stage}`;
  }
  const stage = LO_STAGE_ORDER[stageIndex] ?? LO_STAGE_ORDER[0];
  return `${pmqLoHref(loNumber)}?stage=${stage}`;
}

export function v4MockHref(course: SlyPlanCourse): string {
  return course === "pfq" ? PFQ_MOCK_HREF : pmqMockHref("lite", 1);
}

export function v4PricingHref(course: SlyPlanCourse): string {
  return course === "pfq" ? PFQ_PRICING_HREF : PMQ_PRICING_HREF;
}

export function v4CommandWordsHref(course: SlyPlanCourse): string {
  return course === "pfq"
    ? "/dashboard/course?tab=guide"
    : "/courses/pmq-in-5-days#pmq-command-words-heading";
}

export function v4ContinueLabel(
  course: SlyPlanCourse,
  loNumber: number,
  stageIndex: number,
): string {
  const meta = ["Orient", "Learn", "Polish", "Drill", "Lock in"] as const;
  const stageName = meta[stageIndex] ?? "Orient";
  const unit = course === "pfq" ? `Objective ${loNumber}` : `LO ${loNumber}`;
  return `Continue ${unit} · ${stageName}`;
}

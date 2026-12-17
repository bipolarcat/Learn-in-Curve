/**
 * LIC fields for a page-help turn (LIC-247).
 * The question stem and explanation only. Never the answer key.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import type { SlyPageHelpPayload } from "@/lib/sly/page-help";

export type PageHelpBankFields = {
  prompt: string;
  explanation: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export async function loadPageHelpBankFields(
  supabase: SupabaseClient,
  page: SlyPageHelpPayload,
): Promise<PageHelpBankFields | null> {
  if (!page.questionId) return null;
  try {
    if (page.courseKey === "pfq") {
      const { data, error } = await supabase
        .from("pfq_questions")
        .select("stem, explanation")
        .eq("id", page.questionId)
        .maybeSingle();
      if (error || !data) return null;
      return {
        prompt: text(data.stem),
        explanation: text(data.explanation),
      };
    }
    const { data, error } = await supabase
      .from("questions")
      .select("prompt, explanation")
      .eq("id", page.questionId)
      .eq("course_id", PMQ_COURSE_ID)
      .maybeSingle();
    if (error || !data) return null;
    return {
      prompt: text(data.prompt),
      explanation: text(data.explanation),
    };
  } catch (err) {
    console.error("sly page help question:", err);
    return null;
  }
}

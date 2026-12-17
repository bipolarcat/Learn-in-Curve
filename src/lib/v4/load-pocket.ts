import type { SupabaseClient, User } from "@supabase/supabase-js";
import { PMQ_COURSE_ID } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID } from "@/lib/pfq/constants";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { createServiceClient } from "@/lib/supabase/admin";
import { asQuestionRow } from "@/lib/pfq/question-row";
import { selectPfqFreeSampleIds } from "@/lib/pfq/free-sample";
import type { PfqQuestionRow } from "@/lib/pfq/types";
import {
  getPfqObjectiveQuizScores,
  getPmqLoQuizScores,
} from "@/lib/v4/quiz-scores";
import {
  listDueDeckRows,
  syncMistakesDeck,
} from "@/lib/v4/mistakes-deck-sync";
import {
  assemblePocketIds,
  normalizePocketOptions,
  POCKET_SIZE,
  type PocketBankRef,
  type PocketQuestion,
} from "@/lib/v4/pocket-practice";
import type { SlyPlanCourse } from "@/lib/v4/sly-plan";

const PFQ_BANK_COLUMNS =
  "id, stem, options, items, objective, learning_outcome, variant, active, mock_set, type";
const PFQ_SAMPLE_COLUMNS =
  "id, objective, learning_outcome, variant, active, mock_set, type";

export type PocketPracticeModel = {
  course: SlyPlanCourse;
  questions: PocketQuestion[];
};

type BankBody = {
  prompt: string;
  options: string[] | Record<string, string>;
  items?: string[] | null;
  loNumber: number;
};

export async function loadPocketPractice(
  supabase: SupabaseClient,
  user: User,
  course: SlyPlanCourse,
): Promise<PocketPracticeModel> {
  const courseId = course === "pfq" ? PFQ_COURSE_ID : PMQ_COURSE_ID;
  const tier =
    course === "pfq"
      ? await getPfqTier(supabase, user.id)
      : await getPmqTier(supabase, user.id);

  await syncMistakesDeck({
    supabase,
    userId: user.id,
    course,
    courseId,
    tier,
  });

  const [dueRows, scores, deckIds] = await Promise.all([
    listDueDeckRows(supabase, user.id, course),
    course === "pfq"
      ? getPfqObjectiveQuizScores(supabase, user.id)
      : getPmqLoQuizScores(supabase, user.id),
    listDeckIds(supabase, user.id, course),
  ]);

  const bank = await loadBank(supabase, course, tier);

  const dueCandidates = dueRows
    .map((row) => String(row.question_id))
    .slice(0, POCKET_SIZE * 6);
  const missingDue = dueCandidates.filter((id) => !bank.bodies.has(id));
  if (missingDue.length > 0) {
    try {
      const extra =
        course === "pfq"
          ? await loadPfqByIds(missingDue, tier)
          : await loadPmqByIds(supabase, missingDue);
      for (const [id, body] of extra) bank.bodies.set(id, body);
    } catch (err) {
      console.error("pocket due questions failed:", err);
    }
  }

  const usableDue = dueCandidates.filter((id) => bank.bodies.has(id));
  const ids = assemblePocketIds({
    dueIds: usableDue,
    scores,
    bank: bank.refs,
    deckIds,
  });

  const questions = ids.flatMap((id) => {
    const body = bank.bodies.get(id);
    if (!body) return [];
    const question: PocketQuestion = {
      id,
      prompt: body.prompt,
      options: body.options,
    };
    if (body.items && body.items.length > 0) question.items = body.items;
    return [question];
  });

  return { course, questions };
}

async function loadBank(
  supabase: SupabaseClient,
  course: SlyPlanCourse,
  tier: "starter" | "pro" | "ai_pro",
): Promise<{ refs: PocketBankRef[]; bodies: Map<string, BankBody> }> {
  try {
    return course === "pfq"
      ? await loadPfqBank(tier)
      : await loadPmqBank(supabase);
  } catch (err) {
    console.error("pocket bank failed:", err);
    return { refs: [], bodies: new Map() };
  }
}

async function listDeckIds(
  supabase: SupabaseClient,
  userId: string,
  course: SlyPlanCourse,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("mistakes_deck")
    .select("question_id")
    .eq("user_id", userId)
    .eq("course", course);
  if (error) {
    console.error("pocket deck ids failed:", error.message);
    return [];
  }
  return (data ?? []).map((row) => String(row.question_id));
}

async function loadPmqBank(supabase: SupabaseClient): Promise<{
  refs: PocketBankRef[];
  bodies: Map<string, BankBody>;
}> {
  const [{ data: sections, error: sectionError }, { data: questions, error }] =
    await Promise.all([
      supabase
        .from("sections")
        .select("id, order_index")
        .eq("course_id", PMQ_COURSE_ID),
      supabase
        .from("questions")
        .select("id, prompt, options, section_id")
        .eq("context", "practice_quiz")
        .eq("question_type", "multiple_choice"),
    ]);
  if (sectionError) console.error("pocket pmq sections failed:", sectionError.message);
  if (error) console.error("pocket pmq bank failed:", error.message);

  const loBySection = new Map<string, number>();
  for (const section of sections ?? []) {
    const lo = Number(section.order_index);
    if (Number.isInteger(lo) && lo > 0) loBySection.set(String(section.id), lo);
  }

  const refs: PocketBankRef[] = [];
  const bodies = new Map<string, BankBody>();
  for (const row of questions ?? []) {
    const options = normalizePocketOptions(row.options);
    const prompt = String(row.prompt ?? "").trim();
    const loNumber = loBySection.get(String(row.section_id ?? ""));
    if (!options || !prompt || loNumber == null) continue;
    const id = String(row.id);
    refs.push({ id, loNumber });
    bodies.set(id, { prompt, options, loNumber });
  }
  return { refs, bodies };
}

async function loadPmqByIds(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Map<string, BankBody>> {
  const bodies = new Map<string, BankBody>();
  if (ids.length === 0) return bodies;
  const { data, error } = await supabase
    .from("questions")
    .select("id, prompt, options, question_type")
    .in("id", ids);
  if (error) {
    console.error("pocket pmq due questions failed:", error.message);
    return bodies;
  }
  for (const row of data ?? []) {
    if (row.question_type !== "multiple_choice") continue;
    const options = normalizePocketOptions(row.options);
    const prompt = String(row.prompt ?? "").trim();
    if (!options || !prompt) continue;
    bodies.set(String(row.id), { prompt, options, loNumber: 0 });
  }
  return bodies;
}

function pfqItems(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
  return items.length > 0 ? items : null;
}

function pfqRowFromBank(raw: Record<string, unknown>): PfqQuestionRow {
  return asQuestionRow({
    ...raw,
    day: 1,
    verb: "",
    traps: [],
    answer: "",
    explanation: "",
    tip: null,
    mock_suitable: false,
  });
}

export async function loadPfqFreeSampleIdSet(): Promise<Set<string>> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("pfq_questions")
    .select(PFQ_SAMPLE_COLUMNS)
    .eq("active", true);
  if (error) {
    console.error("pocket pfq free sample failed:", error.message);
    return new Set();
  }
  const rows = (data ?? []).map((raw) =>
    pfqRowFromBank(raw as Record<string, unknown>),
  );
  return new Set(selectPfqFreeSampleIds(rows));
}

async function loadPfqBank(
  tier: "starter" | "pro" | "ai_pro",
): Promise<{ refs: PocketBankRef[]; bodies: Map<string, BankBody> }> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("pfq_questions")
    .select(PFQ_BANK_COLUMNS)
    .eq("active", true)
    .is("mock_set", null);
  if (error) console.error("pocket pfq bank failed:", error.message);

  const rawRows = (data ?? []) as Record<string, unknown>[];
  const free =
    tier === "starter"
      ? new Set(selectPfqFreeSampleIds(rawRows.map((raw) => pfqRowFromBank(raw))))
      : null;

  const refs: PocketBankRef[] = [];
  const bodies = new Map<string, BankBody>();
  for (const raw of rawRows) {
    const id = String(raw.id ?? "");
    if (!id || String(raw.type ?? "") !== "single") continue;
    if (free && !free.has(id)) continue;
    const options = normalizePocketOptions(raw.options);
    const prompt = String(raw.stem ?? "").trim();
    const loNumber = Number(raw.objective);
    if (!options || !prompt || !Number.isInteger(loNumber)) continue;
    refs.push({ id, loNumber });
    bodies.set(id, {
      prompt,
      options,
      loNumber,
      items: pfqItems(raw.items),
    });
  }
  return { refs, bodies };
}

async function loadPfqByIds(
  ids: string[],
  tier: "starter" | "pro" | "ai_pro",
): Promise<Map<string, BankBody>> {
  const bodies = new Map<string, BankBody>();
  if (ids.length === 0) return bodies;
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("pfq_questions")
    .select("id, stem, options, items, type, objective, mock_set")
    .in("id", ids);
  if (error) {
    console.error("pocket pfq due questions failed:", error.message);
    return bodies;
  }
  const free = tier === "starter" ? await loadPfqFreeSampleIdSet() : null;
  for (const row of data ?? []) {
    if (row.type !== "single") continue;
    const id = String(row.id);
    if (free && !free.has(id)) continue;
    const options = normalizePocketOptions(row.options);
    const prompt = String(row.stem ?? "").trim();
    if (!options || !prompt) continue;
    bodies.set(String(row.id), {
      prompt,
      options,
      loNumber: Number(row.objective) || 0,
      items: pfqItems(row.items),
    });
  }
  return bodies;
}

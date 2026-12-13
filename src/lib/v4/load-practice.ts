import type { SupabaseClient, User } from "@supabase/supabase-js";
import { PMQ_COURSE_ID, PMQ_LO_TITLES, PMQ_SECTION_COUNT, pmqMockHref } from "@/lib/pmq/constants";
import { PFQ_COURSE_ID, PFQ_MOCK_HREF, PFQ_PRICING_HREF } from "@/lib/pfq/constants";
import { pfqObjectiveDisplayTitle } from "@/lib/pfq/outcome-titles";
import { getPmqTier } from "@/lib/pmq/queries";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { canAccessMockExam } from "@/lib/pmq/tiers";
import { canAccessPfqMock } from "@/lib/pfq/tiers";
import { PMQ_PRICING_HREF } from "@/lib/pmq/pro-intent";
import { loNeedsWork, type SlyPlanCourse } from "@/lib/v4/sly-plan";
import { getPmqLoQuizScores, getPfqObjectiveQuizScores } from "@/lib/v4/quiz-scores";
import { v4LoHref, v4PricingHref } from "@/lib/v4/lo-href";
import {
  countDueRetries,
  listDueDeckRows,
  syncMistakesDeck,
} from "@/lib/v4/mistakes-deck-sync";
import type { DeckQuestion } from "@/components/v4/practice/DeckRetryCard";
import type { PracticeLoRow, PracticeMockRow } from "@/components/v4/practice/V4PracticeView";

export async function loadV4Practice(
  supabase: SupabaseClient,
  user: User,
  course: SlyPlanCourse,
) {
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

  const [dueCount, dueRows, scores] = await Promise.all([
    countDueRetries(supabase, user.id, course),
    listDueDeckRows(supabase, user.id, course),
    course === "pfq"
      ? getPfqObjectiveQuizScores(supabase, user.id)
      : getPmqLoQuizScores(supabase, user.id),
  ]);

  const ids = dueRows.map((r) => String(r.question_id));
  const questions = await loadDeckQuestions(supabase, course, ids);

  const scoreMap = new Map(scores.map((s) => [s.loNumber, s]));
  const total = course === "pfq" ? 10 : PMQ_SECTION_COUNT;
  const quizLos: PracticeLoRow[] = [];
  for (let n = 1; n <= total; n += 1) {
    const score = scoreMap.get(n);
    const needsWork = score ? loNeedsWork(score) : false;
    const title =
      course === "pfq"
        ? `Objective ${n}: ${pfqObjectiveDisplayTitle(n)}`
        : `LO ${n}: ${PMQ_LO_TITLES[n] ?? ""}`;
    quizLos.push({
      loNumber: n,
      title,
      href: v4LoHref(course, n, 3),
      needsWork,
    });
  }
  quizLos.sort((a, b) => Number(b.needsWork) - Number(a.needsWork) || a.loNumber - b.loNumber);

  const recallLos: PracticeLoRow[] = quizLos.map((row) => ({
    ...row,
    href: v4LoHref(course, row.loNumber, 1),
  }));

  const mocks: PracticeMockRow[] =
    course === "pfq"
      ? [1, 2, 3].map((n) => ({
          label: `Mock exam ${n}`,
          href: `${PFQ_MOCK_HREF}`,
          locked: !canAccessPfqMock(tier),
          lockHref: PFQ_PRICING_HREF,
        }))
      : [1, 2, 3, 4].map((n) => ({
          label: `Mock exam ${n}`,
          href: pmqMockHref(n === 1 ? "lite" : "full", n as 1 | 2 | 3 | 4),
          locked: !canAccessMockExam(tier, n as 1 | 2 | 3 | 4),
          lockHref: PMQ_PRICING_HREF,
        }));

  return {
    dueCount,
    starterCapped: tier === "starter",
    starterLockHref: tier === "starter" ? v4PricingHref(course) : null,
    questions,
    quizLos,
    recallLos,
    mocks,
  };
}

async function loadDeckQuestions(
  supabase: SupabaseClient,
  course: SlyPlanCourse,
  ids: string[],
): Promise<DeckQuestion[]> {
  if (ids.length === 0) return [];
  if (course === "pmq") {
    const { data, error } = await supabase
      .from("questions")
      .select("id, prompt, options")
      .in("id", ids);
    if (error) {
      console.error("deck pmq questions failed:", error.message);
      return [];
    }
    const byId = new Map((data ?? []).map((q) => [String(q.id), q]));
    return ids.flatMap((id) => {
      const q = byId.get(id);
      if (!q) return [];
      return [
        {
          id,
          prompt: String(q.prompt ?? ""),
          options: (q.options as string[] | Record<string, string> | null) ?? null,
          kind: "pmq" as const,
        },
      ];
    });
  }

  const { data, error } = await supabase
    .from("pfq_questions")
    .select("id, stem, options")
    .in("id", ids);
  if (error) {
    console.error("deck pfq questions failed:", error.message);
    return [];
  }
  const byId = new Map((data ?? []).map((q) => [String(q.id), q]));
  return ids.flatMap((id) => {
    const q = byId.get(id);
    if (!q) return [];
    return [
      {
        id,
        prompt: String(q.stem ?? ""),
        options: (q.options as Record<string, string> | null) ?? null,
        kind: "pfq" as const,
      },
    ];
  });
}

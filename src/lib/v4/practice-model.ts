import { pmqMockHref } from "@/lib/pmq/constants";
import { PFQ_MOCK_HREF, PFQ_PRICING_HREF } from "@/lib/pfq/constants";
import { PMQ_PRICING_HREF } from "@/lib/pmq/pro-intent";
import { canAccessMockExam, type PmqTier } from "@/lib/pmq/tiers";
import { canAccessPfqMock, type PfqTier } from "@/lib/pfq/tiers";

export type PracticeCourse = "pmq" | "pfq";
export type PracticeTier = PmqTier | PfqTier;

export type PracticeMockRow = {
  label: string;
  href: string;
  locked: boolean;
  lockHref: string;
  status: string;
};

export function mockListStatus(input: {
  started: boolean;
  inProgress: boolean;
  timedOut: boolean;
  score: number | null;
  maxScore: number | null;
}): string {
  if (!input.started) return "Not started";
  if (input.timedOut) return "Time ran out";
  if (input.inProgress) return "In progress";
  if (input.score != null && input.maxScore != null) {
    return `Finished · ${input.score}/${input.maxScore}`;
  }
  return "Finished";
}

/**
 * Practice tab payload. Course-wide only: the Mistakes deck and mocks.
 * Per-LO quiz and recall stay inside each LO, so this never returns those rows.
 */
export function buildV4PracticeModel<TQuestion>(input: {
  course: PracticeCourse;
  tier: PracticeTier;
  dueCount: number;
  questions: TQuestion[];
  mockStatus?: Record<number, string>;
}) {
  const statusFor = (n: number) => input.mockStatus?.[n] ?? "Not started";
  const mocks: PracticeMockRow[] =
    input.course === "pfq"
      ? [1, 2, 3].map((n) => ({
          label: `Mock exam ${n}`,
          href: `${PFQ_MOCK_HREF}`,
          locked: !canAccessPfqMock(input.tier),
          lockHref: PFQ_PRICING_HREF,
          status: statusFor(n),
        }))
      : [1, 2, 3, 4].map((n) => ({
          label: `Mock exam ${n}`,
          href: pmqMockHref(n === 1 ? "lite" : "full", n as 1 | 2 | 3 | 4),
          locked: !canAccessMockExam(input.tier, n as 1 | 2 | 3 | 4),
          lockHref: PMQ_PRICING_HREF,
          status: statusFor(n),
        }));

  return {
    dueCount: input.dueCount,
    starterCapped: input.tier === "starter",
    starterLockHref:
      input.tier === "starter"
        ? input.course === "pfq"
          ? PFQ_PRICING_HREF
          : PMQ_PRICING_HREF
        : null,
    questions: input.questions,
    mocks,
  };
}

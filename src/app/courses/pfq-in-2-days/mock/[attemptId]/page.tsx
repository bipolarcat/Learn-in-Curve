import type { Metadata } from "next";
import { PfqMockSession } from "@/components/pfq/PfqMockSession";
import { loadPfqAttempt } from "@/lib/pfq/actions";
import { requirePfqProOrRedirect } from "@/lib/pfq/require-pro";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { getSlyEntitlement } from "@/lib/pmq/queries";
import { canAccessSlyFromFeature } from "@/lib/pmq/tiers";
import { showSlyPageHelp } from "@/lib/sly/page-help";
import { createClient } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { PFQ_MOCK_HREF } from "@/lib/pfq/constants";
import { buildTitle } from "@/lib/seo/title";

type Props = {
  params: Promise<{ attemptId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { attemptId } = await params;
  return {
    title: buildTitle("PFQ Mock Attempt"),
    robots: { index: false, follow: false },
    alternates: {
      canonical: `https://www.learnincurve.com${PFQ_MOCK_HREF}/${attemptId}`,
    },
  };
}

export default async function PfqMockAttemptPage({ params }: Props) {
  await requirePfqProOrRedirect();
  const { attemptId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [flags, tier, loaded, slyEntitlement] = await Promise.all([
    resolveV4Flags(),
    getPfqTier(supabase, user?.id),
    loadPfqAttempt({ attemptId }),
    user ? getSlyEntitlement(supabase, user.id) : Promise.resolve(null),
  ]);
  const mockSet = loaded.ok ? loaded.mockSet ?? undefined : undefined;
  const slyPageHelp = showSlyPageHelp({
    v4Sly: flags.v4Sly,
    tier,
    slyEntitled: canAccessSlyFromFeature(slyEntitlement?.feature),
    trial: false,
    inTimedMock: false,
  });

  return (
    <PfqMockSession
      userTier={tier}
      attemptId={attemptId}
      mockSet={mockSet}
      v4App={flags.v4App}
      v4Mock={flags.v4Mock}
      slyPageHelp={slyPageHelp}
    />
  );
}

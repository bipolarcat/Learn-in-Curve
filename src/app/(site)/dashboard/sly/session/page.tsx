import { redirect } from "next/navigation";
import { WeakestSession } from "@/components/v4/sly/WeakestSession";
import { slyEntryPoint } from "@/lib/sly/session-analytics";
import { loadOrStartWeakestSession } from "@/lib/sly/weakest-session-actions";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";

/** Fix my weakest LO (LIC-246). Behind v4_sly, AI Pro and legacy Sly only. */
export default async function WeakestSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");
  const params = await searchParams;
  const initial = await loadOrStartWeakestSession();
  if (!initial.ok && initial.error === "Not signed in") {
    redirect("/auth/sign-in");
  }
  return (
    <WeakestSession initial={initial} entryPoint={slyEntryPoint(params.from)} />
  );
}

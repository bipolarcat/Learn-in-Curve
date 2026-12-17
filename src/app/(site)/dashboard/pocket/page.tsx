import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { loadPocketPractice } from "@/lib/v4/load-pocket";
import { PocketSession } from "@/components/v4/pocket/PocketSession";
import { PFQ_SLUG } from "@/lib/pfq/constants";

type PocketPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PocketPracticePage({ searchParams }: PocketPageProps) {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  const user = await getCurrentUser();
  if (!user) redirect("/auth/sign-in");

  const params = searchParams ? await searchParams : {};
  const set = typeof params.set === "string" ? params.set : "start";

  const supabase = await createClient();
  const shell = await loadV4ShellData(supabase, user);
  const course = shell.activeSlug === PFQ_SLUG ? "pfq" : "pmq";
  const model = await loadPocketPractice(supabase, user, course);

  return <PocketSession key={set} course={model.course} questions={model.questions} />;
}

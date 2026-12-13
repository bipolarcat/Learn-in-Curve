import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { loadV4Practice } from "@/lib/v4/load-practice";
import { V4PracticeView } from "@/components/v4/practice/V4PracticeView";
import { PFQ_SLUG } from "@/lib/pfq/constants";

export default async function V4PracticePage() {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  const user = await getCurrentUser();
  if (!user) redirect("/auth/sign-in");

  const supabase = await createClient();
  const shell = await loadV4ShellData(supabase, user);
  const course = shell.activeSlug === PFQ_SLUG ? "pfq" : "pmq";
  const model = await loadV4Practice(supabase, user, course);

  return <V4PracticeView {...model} />;
}

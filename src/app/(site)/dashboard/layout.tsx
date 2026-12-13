import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { AppShell } from "@/components/v4/AppShell";
import { V4AnalyticsPerson } from "@/components/v4/V4AnalyticsPerson";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const flags = await resolveV4Flags();

  if (!flags.v4App) {
    return (
      <>
        <V4AnalyticsPerson v4App={false} v4Mock={false} />
        {children}
      </>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/auth/sign-in");
  }

  const shell = await loadV4ShellData(supabase, user);

  return (
    <>
      <V4AnalyticsPerson v4App={flags.v4App} v4Mock={flags.v4Mock} />
      <AppShell
        courses={shell.courses}
        activeSlug={shell.activeSlug}
        examDate={shell.examDate}
      >
        {children}
      </AppShell>
    </>
  );
}

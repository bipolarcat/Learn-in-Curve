import { createClient } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { V4FlagProvider } from "@/components/v4/V4FlagContext";
import { V4ShellGate } from "@/components/v4/V4ShellGate";

/**
 * Persistent v4 shell for flag-on users. Lives in the root layout so moving
 * between `/dashboard/*` and `/courses/*` does not remount the rail or tab bar.
 * Flag off: passthrough, no extra chrome.
 */
export async function V4RootChrome({
  children,
}: {
  children: React.ReactNode;
}) {
  const flags = await resolveV4Flags();
  if (!flags.v4App) {
    return <>{children}</>;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const shell = user ? await loadV4ShellData(supabase, user) : null;

  return (
    <V4FlagProvider value={{ v4App: flags.v4App, v4Mock: flags.v4Mock }}>
      <V4ShellGate
        enabled={Boolean(shell)}
        courses={shell?.courses ?? []}
        activeSlug={shell?.activeSlug ?? null}
        examDate={shell?.examDate ?? null}
      >
        {children}
      </V4ShellGate>
    </V4FlagProvider>
  );
}

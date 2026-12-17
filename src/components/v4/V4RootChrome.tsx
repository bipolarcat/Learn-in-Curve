import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { DEFAULT_AVATAR_ID } from "@/lib/avatars";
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

  const user = await getCurrentUser();
  const supabase = await createClient();
  const shell = user ? await loadV4ShellData(supabase, user) : null;

  return (
    <V4FlagProvider
      value={{
        v4App: flags.v4App,
        v4Mock: flags.v4Mock,
        v4Sly: flags.v4Sly,
        v4Site: flags.v4Site,
      }}
    >
      <V4ShellGate
        enabled={Boolean(shell)}
        courses={shell?.courses ?? []}
        activeSlug={shell?.activeSlug ?? null}
        sidebarCollapsed={shell?.sidebarCollapsed ?? false}
        learner={
          shell?.learner ?? {
            name: "You",
            avatarId: DEFAULT_AVATAR_ID,
            slyUnlocked: false,
          }
        }
      >
        {children}
      </V4ShellGate>
    </V4FlagProvider>
  );
}

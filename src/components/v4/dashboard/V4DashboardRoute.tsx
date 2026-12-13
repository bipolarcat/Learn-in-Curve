import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { loadV4Dashboard } from "@/lib/v4/load-dashboard";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { getUserProfile } from "@/lib/profile";
import { DashboardHeader } from "@/components/v4/dashboard/DashboardHeader";
import { V4DashboardView } from "@/components/v4/dashboard/V4DashboardView";
import { V4Skeleton } from "@/components/v4/V4Skeleton";
import { v4Page } from "@/lib/v4/ui";

async function HeaderSlot() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [shell, profile] = await Promise.all([
    loadV4ShellData(supabase, user),
    getUserProfile(supabase, user),
  ]);
  return (
    <DashboardHeader
      courses={shell.courses}
      activeSlug={shell.activeSlug}
      seenAt={profile.whats_new_seen_at}
      avatarId={profile.avatar_id}
    />
  );
}

async function BodySlot() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const model = await loadV4Dashboard(supabase, user);
  return <V4DashboardView model={model} hideHeader />;
}

export async function V4DashboardRoute() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/sign-in");

  return (
    <div className={v4Page}>
      <Suspense fallback={<V4Skeleton className="h-11 w-48" />}>
        <HeaderSlot />
      </Suspense>
      <Suspense
        fallback={
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <V4Skeleton className="h-40 w-full" />
            <V4Skeleton className="h-40 w-full" />
          </div>
        }
      >
        <BodySlot />
      </Suspense>
    </div>
  );
}

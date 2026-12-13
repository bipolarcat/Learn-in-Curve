import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import {
  loadV4DashboardFast,
  loadV4DashboardSlow,
} from "@/lib/v4/load-dashboard";
import {
  V4DashboardFastView,
  V4DashboardSlowView,
} from "@/components/v4/dashboard/V4DashboardView";
import { V4Skeleton } from "@/components/v4/V4Skeleton";
import { v4Page } from "@/lib/v4/ui";
import { timed } from "@/lib/v4/server-timing";

async function FastSlot() {
  return timed("dashboard.route.fastSlot", async () => {
    const user = await getCurrentUser();
    if (!user) return null;
    const supabase = await createClient();
    const model = await loadV4DashboardFast(supabase, user);
    return <V4DashboardFastView model={model} />;
  });
}

async function SlowSlot() {
  return timed("dashboard.route.slowSlot", async () => {
    const user = await getCurrentUser();
    if (!user) return null;
    const supabase = await createClient();
    const model = await loadV4DashboardSlow(supabase, user);
    return <V4DashboardSlowView model={model} />;
  });
}

/**
 * Stream header + exam card first (cheap). Plan / week / continue behind
 * Suspense. Deck sync is not on this path (Practice still syncs).
 */
export async function V4DashboardRoute() {
  const user = await timed("dashboard.route.auth", () => getCurrentUser());
  if (!user) redirect("/auth/sign-in");

  return (
    <div className={v4Page}>
      <Suspense fallback={<V4Skeleton className="h-40 w-full" />}>
        <FastSlot />
      </Suspense>
      <Suspense
        fallback={
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <V4Skeleton className="h-40 w-full" />
            <V4Skeleton className="h-40 w-full" />
          </div>
        }
      >
        <SlowSlot />
      </Suspense>
    </div>
  );
}

import { v4Card, v4Page, v4Reading } from "@/lib/v4/ui";

export function V4Skeleton({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      className={`v4-shimmer rounded-[var(--v4-radius-button)] ${className}`}
      aria-hidden
    />
  );
}

export function V4DashboardSkeleton() {
  return (
    <div className={v4Page} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="flex items-center justify-between">
        <V4Skeleton className="h-5 w-40" />
        <div className="flex gap-2">
          <V4Skeleton className="size-11 rounded-full" />
          <V4Skeleton className="size-11 rounded-full" />
        </div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="grid gap-4">
          <div className={v4Card}>
            <V4Skeleton className="h-9 w-44" />
            <V4Skeleton className="mt-3 h-4 w-32" />
            <V4Skeleton className="mt-4 h-4 w-56" />
          </div>
          <div className={v4Card}>
            <V4Skeleton className="h-6 w-24" />
            <V4Skeleton className="mt-4 h-11 w-full" />
            <V4Skeleton className="mt-2 h-11 w-full" />
          </div>
        </div>
        <div className="grid gap-4">
          <div className={v4Card}>
            <V4Skeleton className="h-6 w-28" />
            <V4Skeleton className="mt-4 h-11 w-48" />
          </div>
          <div className={v4Card}>
            <V4Skeleton className="h-6 w-28" />
            <div className="mt-4 grid grid-cols-7 gap-1.5">
              {Array.from({ length: 7 }).map((_, i) => (
                <V4Skeleton key={i} className="mx-auto size-9 rounded-full" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function V4YouSkeleton() {
  return (
    <div className={v4Page} aria-busy="true">
      <span className="sr-only">Loading</span>
      <div className="flex items-center gap-3">
        <V4Skeleton className="size-16 rounded-full" />
        <div className="grid gap-2">
          <V4Skeleton className="h-7 w-40" />
          <V4Skeleton className="h-4 w-48" />
        </div>
      </div>
      <div className={`${v4Card} mt-6`}>
        <V4Skeleton className="h-5 w-24" />
        <V4Skeleton className="mt-3 h-11 w-full" />
      </div>
      <div className={`${v4Card} mt-4`}>
        <V4Skeleton className="h-5 w-32" />
        <V4Skeleton className="mt-3 h-11 w-full" />
        <V4Skeleton className="mt-2 h-11 w-full" />
      </div>
    </div>
  );
}

/** Matches the fast dashboard slot: header, exam card, pocket card. */
export function V4DashboardFastSkeleton() {
  return (
    <div aria-hidden>
      <div className="flex items-center justify-between">
        <V4Skeleton className="h-5 w-40" />
        <div className="flex gap-2">
          <V4Skeleton className="size-11 rounded-full" />
          <V4Skeleton className="size-11 rounded-full" />
        </div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className={v4Card}>
          <V4Skeleton className="h-9 w-44" />
          <V4Skeleton className="mt-3 h-4 w-32" />
          <V4Skeleton className="mt-4 h-4 w-56" />
        </div>
        <div className="hidden lg:block" />
      </div>
      <div className={`${v4Card} mt-4`}>
        <V4Skeleton className="h-6 w-36" />
        <V4Skeleton className="mt-3 h-4 w-full" />
        <V4Skeleton className="mt-4 h-11 w-40" />
      </div>
    </div>
  );
}

export function V4DashboardSlowSkeleton() {
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2" aria-hidden>
      <div className={`${v4Card} min-h-[16rem]`}>
        <V4Skeleton className="h-6 w-24" />
        <V4Skeleton className="mt-4 h-28 w-full" />
        <div className="mt-3 flex gap-2">
          <V4Skeleton className="h-11 w-28" />
          <V4Skeleton className="h-11 w-32" />
          <V4Skeleton className="h-11 w-28" />
        </div>
      </div>
      <div className="grid gap-4">
        <div className={v4Card}>
          <V4Skeleton className="h-6 w-28" />
          <V4Skeleton className="mt-4 h-11 w-48" />
        </div>
        <div className={v4Card}>
          <V4Skeleton className="h-6 w-28" />
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {Array.from({ length: 7 }).map((_, i) => (
              <V4Skeleton key={i} className="mx-auto size-9 rounded-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function V4SlySkeleton() {
  return (
    <div className={`${v4Page} flex min-h-[70dvh] flex-col`} aria-busy="true">
      <span className="sr-only">Loading</span>
      <V4Skeleton className="h-8 w-24" />
      <div className={`${v4Card} mt-5 flex flex-1 flex-col justify-end gap-3`}>
        <V4Skeleton className="h-16 w-4/5" />
        <V4Skeleton className="ml-auto h-16 w-3/5" />
        <V4Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

/** Cold Practice tab: intro line, deck card, mocks list. */
export function V4PracticeSkeleton() {
  return (
    <div className={v4Page} aria-busy="true">
      <V4Skeleton className="h-8 w-36" />
      <V4Skeleton className="mt-2 h-4 w-full max-w-md" />
      <div className={`${v4Card} mt-5`}>
        <V4Skeleton className="h-6 w-40" />
        <V4Skeleton className="mt-3 h-4 w-56" />
        <V4Skeleton className="mt-4 h-24 w-full" />
      </div>
      <div className={`${v4Card} mt-4`}>
        <V4Skeleton className="h-6 w-24" />
        <V4Skeleton className="mt-3 h-11 w-full" />
        <V4Skeleton className="mt-2 h-11 w-full" />
        <V4Skeleton className="mt-2 h-11 w-full" />
        <V4Skeleton className="mt-2 h-11 w-full" />
      </div>
    </div>
  );
}

export function V4ListSkeleton({ reading = false }: { reading?: boolean }) {
  return (
    <div className={reading ? v4Reading : v4Page} aria-busy="true">
      <span className="sr-only">Loading</span>
      <V4Skeleton className="h-8 w-40" />
      {reading ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <V4Skeleton className="h-11 w-full" />
          <V4Skeleton className="h-11 w-full" />
        </div>
      ) : null}
      <div className={`${v4Card} mt-5`}>
        <V4Skeleton className="h-11 w-full" />
        <V4Skeleton className="mt-2 h-11 w-full" />
        <V4Skeleton className="mt-2 h-11 w-full" />
        <V4Skeleton className="mt-2 h-11 w-3/4" />
      </div>
    </div>
  );
}

export function skeletonForHref(href: string) {
  if (href.startsWith("/dashboard/you")) return <V4YouSkeleton />;
  if (
    href.startsWith("/dashboard/course") ||
    href.startsWith("/courses/")
  ) {
    return <V4ListSkeleton reading />;
  }
  if (href.startsWith("/dashboard/practice")) {
    return <V4PracticeSkeleton />;
  }
  if (href.startsWith("/dashboard/pocket")) {
    return <V4ListSkeleton />;
  }
  if (href.startsWith("/dashboard/sly")) {
    return <V4SlySkeleton />;
  }
  return <V4DashboardSkeleton />;
}

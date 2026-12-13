import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";
import { V4Placeholder } from "@/components/v4/V4Placeholder";
import { getCourseHref } from "@/lib/courses";
import { PMQ_SLUG } from "@/lib/pmq/constants";

/**
 * v4 Course tab (LIC-218). Phase 0: shell + link into the live course overview.
 * Phase 2 restyles the overview and LO stages.
 */
export default async function V4CoursePage() {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");

  const shell = await loadV4ShellData(supabase, user);
  const slug = shell.activeSlug ?? PMQ_SLUG;
  const href = getCourseHref(slug);
  const title =
    shell.courses.find((c) => c.slug === slug)?.title ?? "Your course";

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <V4Placeholder
        title="Course"
        body="Phase 2 restyles the course overview and LO stages. Open your course to keep studying in the shell."
      />
      <Link
        href={href}
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-[var(--v4-radius-button)] bg-[color:var(--v4-action)] px-5 text-sm font-semibold text-[color:var(--v4-ground)]"
      >
        Open {title}
      </Link>
    </div>
  );
}

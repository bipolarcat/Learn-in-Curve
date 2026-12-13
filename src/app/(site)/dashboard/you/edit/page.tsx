import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { getUserProfile } from "@/lib/profile";
import { EditProfileForm } from "@/components/v4/you/EditProfileForm";
import { v4Page } from "@/lib/v4/ui";

export default async function V4EditProfilePage() {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");

  const profile = await getUserProfile(supabase, user);

  return (
    <div className={v4Page}>
      <Link
        href="/dashboard/you"
        className="text-sm font-semibold text-[color:var(--v4-green)]"
      >
        Back to You
      </Link>
      <h1 className="mt-3 font-[family-name:var(--v4-font-display)] text-2xl font-extrabold">
        Edit profile
      </h1>
      <div className="mt-5">
        <EditProfileForm initial={profile} email={user.email ?? ""} />
      </div>
    </div>
  );
}

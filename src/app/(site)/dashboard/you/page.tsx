import { redirect } from "next/navigation";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { V4Placeholder } from "@/components/v4/V4Placeholder";

/** v4 You tab placeholder (LIC-218 / filled by LIC-220). */
export default async function V4YouPage() {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  return (
    <V4Placeholder
      title="You"
      body="Profile, exam date and account controls move here in Phase 1. Until then, use the existing account page from the old menu if you need to edit details."
    />
  );
}

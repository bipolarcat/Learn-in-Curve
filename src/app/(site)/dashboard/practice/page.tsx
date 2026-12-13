import { redirect } from "next/navigation";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { V4Placeholder } from "@/components/v4/V4Placeholder";

/** v4 Practice tab placeholder (LIC-218 / filled by LIC-222). */
export default async function V4PracticePage() {
  const flags = await resolveV4Flags();
  if (!flags.v4App) redirect("/dashboard");

  return (
    <V4Placeholder
      title="Practice"
      body="The Mistakes deck and practice flow land in Phase 2. Your quiz history is already saved."
    />
  );
}

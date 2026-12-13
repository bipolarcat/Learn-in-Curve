import { V4AnalyticsPerson } from "@/components/v4/V4AnalyticsPerson";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { timed } from "@/lib/v4/server-timing";

/**
 * Flag-off: old dashboard, no v4 chrome.
 * Flag-on: chrome comes from `V4RootChrome` in the root layout so it stays
 * mounted when hopping to `/courses/*`.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const flags = await timed("dashboard.layout.flags", () => resolveV4Flags());

  return (
    <>
      <V4AnalyticsPerson v4App={flags.v4App} v4Mock={flags.v4Mock} />
      {children}
    </>
  );
}

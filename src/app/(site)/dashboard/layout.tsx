import { V4AnalyticsPerson } from "@/components/v4/V4AnalyticsPerson";

/**
 * Flag-off: old dashboard, no v4 chrome.
 * Flag-on: chrome comes from `V4RootChrome` in the root layout so it stays
 * mounted when hopping to `/courses/*`.
 *
 * Sync layout on purpose (LIC-232): do not re-resolve v4 flags here. The
 * parent `(site)/layout` already put them in `V4FlagProvider`.
 */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <V4AnalyticsPerson />
      {children}
    </>
  );
}

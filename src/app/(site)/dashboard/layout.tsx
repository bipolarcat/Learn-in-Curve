import { V4AnalyticsPerson } from "@/components/v4/V4AnalyticsPerson";
import { v4PwaMetadata } from "@/lib/v4/pwa-document";

export const generateMetadata = v4PwaMetadata;

/**
 * Flag-off: old dashboard, no v4 chrome.
 * Flag-on: chrome comes from `V4RootChrome` in the root layout so it stays
 * mounted when hopping to `/courses/*`.
 *
 * Sync layout on purpose (LIC-232): the body does not re-resolve v4 flags.
 * The parent `(site)/layout` already put them in `V4FlagProvider`.
 * `generateMetadata` calls the same cached resolver so the manifest is
 * added only when `v4_app` is on.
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

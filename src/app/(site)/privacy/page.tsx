import { readFileSync } from "fs";
import { join } from "path";
import { LegalPage } from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";

export const metadata = pageMetadata({
  path: "/privacy",
  title: buildTitle("Privacy Policy"),
  description:
    "How Learn in Curve collects, uses and stores personal data for the study platform, including accounts, payments, and exam revision activity.",
});

export default function PrivacyPage() {
  const content = readFileSync(
    join(process.cwd(), "legal", "PRIVACY_POLICY.md"),
    "utf-8",
  );

  return <LegalPage content={content} />;
}

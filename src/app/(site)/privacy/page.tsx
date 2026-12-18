import { readFileSync } from "fs";
import { join } from "path";
import { LegalPage } from "@/components/LegalPage";
import { V4Legal, V4LegalBody } from "@/components/v4-site/V4Legal";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";
import { parseLegalDocument } from "@/lib/v4/legal-doc";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";

export const metadata = pageMetadata({
  path: "/privacy",
  title: buildTitle("Privacy Policy"),
  description:
    "How Learn in Curve collects, uses and stores personal data for the study platform, including accounts, payments, and exam revision activity.",
});

export default async function PrivacyPage() {
  const content = readFileSync(
    join(process.cwd(), "legal", "PRIVACY_POLICY.md"),
    "utf-8",
  );

  const flags = await resolveV4Flags();
  if (flags.v4Site) {
    const doc = parseLegalDocument(content);
    return (
      <V4Legal
        active="privacy"
        title={doc.title}
        updated={doc.updated}
        sections={doc.sections}
      >
        <V4LegalBody body={doc.body} sections={doc.sections} />
      </V4Legal>
    );
  }

  return <LegalPage content={content} />;
}

import { readFileSync } from "fs";
import { join } from "path";
import { LegalPage } from "@/components/LegalPage";
import { CookieSettingsButton } from "@/components/CookieSettingsButton";
import { V4Legal, V4LegalBody } from "@/components/v4-site/V4Legal";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";
import { parseLegalDocument } from "@/lib/v4/legal-doc";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";

export const metadata = pageMetadata({
  path: "/cookies",
  title: buildTitle("Cookie Policy"),
  description:
    "Which cookies Learn in Curve uses, why we use them, and how you can change your preferences for analytics and essential site functions.",
});

export default async function CookiesPage() {
  const content = readFileSync(
    join(process.cwd(), "legal", "COOKIE_NOTICE.md"),
    "utf-8",
  );

  const flags = await resolveV4Flags();
  if (flags.v4Site) {
    const doc = parseLegalDocument(content);
    return (
      <V4Legal
        active="cookies"
        title={doc.title}
        updated={doc.updated}
        sections={doc.sections}
      >
        <V4LegalBody body={doc.body} sections={doc.sections} />
        <CookieSettingsButton />
      </V4Legal>
    );
  }

  return (
    <LegalPage content={content}>
      <CookieSettingsButton />
    </LegalPage>
  );
}

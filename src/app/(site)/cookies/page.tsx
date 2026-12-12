import { readFileSync } from "fs";
import { join } from "path";
import { LegalPage } from "@/components/LegalPage";
import { CookieSettingsButton } from "@/components/CookieSettingsButton";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";

export const metadata = pageMetadata({
  path: "/cookies",
  title: buildTitle("Cookie Policy"),
  description:
    "Which cookies Learn in Curve uses, why we use them, and how you can change your preferences for analytics and essential site functions.",
});

export default function CookiesPage() {
  const content = readFileSync(
    join(process.cwd(), "legal", "COOKIE_NOTICE.md"),
    "utf-8",
  );

  return (
    <LegalPage content={content}>
      <CookieSettingsButton />
    </LegalPage>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { v4SiteLinks } from "@/components/v4-site/links";
import { v4SiteAccountLinks } from "@/lib/v4/site-account";
import { V4ForestSquare, V4InkStar, V4PeachCircle } from "@/components/v4-site/shapes";
import { APM_DISCLAIMER } from "@/lib/legal-copy";
import { PFQ_LEARN_HREF } from "@/lib/pfq/constants";
import { PMQ_SLUG } from "@/lib/pmq/constants";

const PMQ_OVERVIEW_PATH = `/courses/${PMQ_SLUG}`;

const columnLabel =
  "text-[15px] font-semibold text-[color:var(--v4-ground)]";

const columnLink =
  "v4-site-link inline-flex min-h-11 items-center text-[15px] text-[color:var(--v4-site-link)] no-underline hover:text-[color:var(--v4-peach)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-peach)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-forest)]";

const columns: {
  label: string;
  links: { href: string; label: string }[];
}[] = [
  {
    label: "Courses",
    links: [
      { href: v4SiteLinks.courses, label: "All Courses" },
      { href: v4SiteLinks.pmq, label: "PMQ in 5 Days" },
      { href: v4SiteLinks.pfq, label: "PFQ in 2 Days" },
      { href: v4SiteLinks.pricing, label: "Plans" },
    ],
  },
  {
    label: "Free",
    links: [
      { href: v4SiteLinks.mockMe, label: "Mock Me" },
      { href: v4SiteLinks.pmqMock, label: "PMQ mock" },
      { href: v4SiteLinks.pfqMock, label: "PFQ mock" },
      { href: v4SiteLinks.pmpMock, label: "Free PMP readiness check" },
    ],
  },
  {
    label: "Library",
    links: [
      { href: v4SiteLinks.library, label: "The Library" },
      { href: v4SiteLinks.libraryHowHard, label: "How hard is the APM PMQ?" },
      { href: v4SiteLinks.libraryPassMark, label: "APM PMQ pass mark" },
      { href: v4SiteLinks.libraryExamFormat, label: "APM PMQ exam format" },
      { href: v4SiteLinks.libraryVsPfq, label: "APM PMQ vs PFQ" },
    ],
  },
  {
    label: "Company",
    links: [
      { href: v4SiteLinks.about, label: "About" },
      { href: v4SiteLinks.contact, label: "Contact" },
      { href: v4SiteLinks.terms, label: "Terms" },
      { href: v4SiteLinks.privacy, label: "Privacy" },
      { href: v4SiteLinks.cookies, label: "Cookies" },
    ],
  },
];

function InstagramIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 10 V 17 M 8 7 V 7.01 M 12 17 V 10 M 12 13 C 12 10, 17 10, 17 13 V 17" />
    </svg>
  );
}

const socialClass =
  "inline-flex h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-[color:var(--v4-site-social-line)] bg-[color:var(--v4-site-social)] text-[color:var(--v4-ground)] no-underline hover:text-[color:var(--v4-peach)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-peach)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-forest)]";

function showApmDisclaimer(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname === PMQ_OVERVIEW_PATH ||
    pathname === `${PMQ_OVERVIEW_PATH}/` ||
    pathname === PFQ_LEARN_HREF ||
    pathname === `${PFQ_LEARN_HREF}/`
  );
}

/**
 * Green slab footer (LIC-256, LIC-263). Hidden on auth so sign-in still fits.
 * Shapes move. Text does not. The APM line stays on the same course pages
 * as the current footer. `signedIn` comes from the server layout: Start free,
 * or Continue learning to the dashboard.
 */
export function V4SiteFooter({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const account = v4SiteAccountLinks(signedIn);
  if (pathname?.startsWith("/auth")) return null;

  const year = new Date().getFullYear();

  return (
    <div data-v4-site className="bg-[color:var(--v4-ground)] px-3 pb-3 font-v4-body sm:px-6 sm:pb-6">
      <footer className="relative overflow-hidden rounded-[56px] bg-[color:var(--v4-forest)] px-6 pb-9 pt-[72px] text-[color:var(--v4-site-link)] min-[1100px]:px-[72px]">
        <V4PeachCircle className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 min-[1100px]:-right-[60px] min-[1100px]:-top-[70px] min-[1100px]:h-[280px] min-[1100px]:w-[280px]" />
        <V4ForestSquare className="pointer-events-none absolute right-6 top-24 h-12 w-12 min-[1100px]:right-[220px] min-[1100px]:top-[150px] min-[1100px]:h-[90px] min-[1100px]:w-[90px]" />
        <V4InkStar
          tone="paper"
          className="pointer-events-none absolute right-16 top-4 w-8 min-[1100px]:right-[190px] min-[1100px]:top-10 min-[1100px]:w-11"
        />

        <div className="relative flex flex-wrap items-end justify-between gap-7 border-b border-[color:var(--v4-site-rule)] pb-12">
          <h2 className="m-0 min-w-0 leading-none text-[color:var(--v4-ground)]">
            <span className="block font-v4-display text-[clamp(34px,4vw,54px)] font-extrabold tracking-[-0.04em]">
              Ready when you are.
            </span>
            <span className="mt-1 block font-v4-wordmark text-[clamp(40px,4.8vw,64px)] font-semibold italic tracking-[-0.03em] text-[color:var(--v4-peach)]">
              start recalling.
            </span>
          </h2>
          <Link
            href={account.button.href}
            className="v4-site-tap inline-flex min-h-11 shrink-0 items-center rounded-[14px] bg-[color:var(--v4-ground)] px-7 py-[18px] text-[17px] font-semibold text-[color:var(--v4-ink)] no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-peach)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-forest)]"
          >
            {account.button.label}
          </Link>
        </div>

        <div className="relative flex flex-wrap items-start justify-between gap-12 pt-11">
          <div className="flex max-w-[340px] flex-1 basis-[260px] flex-col gap-[18px]">
            <span className="font-v4-wordmark text-[26px] font-semibold text-[color:var(--v4-ground)]">
              Learn in Curve
            </span>
            <div className="flex gap-3">
              <a
                href={v4SiteLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className={socialClass}
                aria-label="Learn in Curve on Instagram"
              >
                <InstagramIcon />
              </a>
              <a
                href={v4SiteLinks.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className={socialClass}
                aria-label="Learn in Curve on LinkedIn"
              >
                <LinkedInIcon />
              </a>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-14 gap-y-8">
            {columns.map((column) => (
              <div key={column.label} className="flex min-w-[8.5rem] flex-col gap-3">
                <span className={columnLabel}>{column.label}</span>
                {column.links.map((link) => (
                  <Link key={link.href + link.label} href={link.href} className={columnLink}>
                    {link.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        <p className="relative mb-0 mt-12 text-[13px] text-[color:var(--v4-site-quiet)]">
          © {year} Learn in Curve
        </p>
        {showApmDisclaimer(pathname) ? (
          <p className="relative mb-0 mt-3 max-w-3xl text-[13px] leading-snug text-[color:var(--v4-site-quiet)]">
            {APM_DISCLAIMER}
          </p>
        ) : null}
      </footer>
    </div>
  );
}

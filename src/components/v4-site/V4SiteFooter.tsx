"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { v4SiteLinks } from "@/components/v4-site/links";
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
 * Full-width compact footer (LIC-277). Hidden on auth. The APM line stays
 * on the same course pages as the current footer. Legal links stay.
 */
export function V4SiteFooter({ signedIn }: { signedIn: boolean }) {
  void signedIn;
  const pathname = usePathname();
  if (pathname?.startsWith("/auth")) return null;

  const year = new Date().getFullYear();

  return (
    <div data-v4-site className="bg-[color:var(--v4-forest)] font-v4-body">
      <footer className="w-full bg-[color:var(--v4-forest)] px-4 py-8 text-[color:var(--v4-site-link)] sm:px-6">
        <div className="relative mx-auto flex max-w-[1200px] flex-wrap items-start justify-between gap-8">
          <div className="flex max-w-[340px] flex-col gap-4">
            <Link
              href={v4SiteLinks.home}
              className="inline-flex min-h-11 items-center gap-2 text-[color:var(--v4-ground)] no-underline"
            >
              <Logo size={32} alt="" />
              <span className="font-v4-wordmark text-[22px] font-semibold">
                Learn in Curve
              </span>
            </Link>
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
          <div className="grid w-full grid-cols-2 gap-x-6 gap-y-6 sm:flex sm:w-auto sm:flex-wrap sm:gap-x-14 sm:gap-y-8">
            {columns.map((column) => (
              <div key={column.label} className="flex min-w-0 flex-col gap-2 sm:min-w-[8.5rem] sm:gap-3">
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

        <p className="relative mb-0 mt-8 text-[13px] text-[color:var(--v4-site-quiet)]">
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

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { v4SiteLinks } from "@/components/v4-site/links";
import { v4SiteAccountLinks } from "@/lib/v4/site-account";

const linkClass =
  "v4-site-link inline-flex min-h-11 items-center text-[15px] font-medium text-[color:var(--v4-ink)] no-underline hover:text-[color:var(--v4-action)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-site-nav)]";

const items = [
  { href: v4SiteLinks.freeMock, label: "Free mock" },
  { href: v4SiteLinks.library, label: "Library" },
  { href: v4SiteLinks.sly, label: "Sly" },
  { href: v4SiteLinks.pricing, label: "Pricing" },
] as const;

/**
 * Floating pill nav for the public site (LIC-256, LIC-263). In document flow,
 * wraps on a phone. No course switch. `signedIn` comes from the server layout
 * so the first paint is Sign in / Start free, or Dashboard / Continue learning.
 * Hidden on `/auth` so the split sign-in can fill the screen (LIC-260).
 */
export function V4SiteNav({ signedIn }: { signedIn: boolean }) {
  const account = v4SiteAccountLinks(signedIn);
  const pathname = usePathname();
  if (pathname?.startsWith("/auth")) return null;

  return (
    <div data-v4-site className="relative z-30 px-3 pt-4 font-v4-body text-[color:var(--v4-ink)] sm:px-6">
      <nav
        aria-label="Primary"
        className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-3.5 rounded-[20px] border-[1.5px] border-[color:var(--v4-site-line)] bg-[color:var(--v4-site-nav)] py-2.5 pl-5 pr-3 shadow-[var(--v4-site-nav-shadow)]"
      >
        <Link
          href={v4SiteLinks.home}
          className="font-v4-wordmark text-[23px] font-semibold tracking-[-0.02em] text-[color:var(--v4-ink)] no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-site-nav)]"
        >
          Learn in Curve
        </Link>
        <div className="flex max-w-full flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-6">
          {items.map((item) => (
            <Link key={item.href + item.label} className={linkClass} href={item.href}>
              {item.label}
            </Link>
          ))}
          <Link className={linkClass} href={account.text.href}>
            {account.text.label}
          </Link>
          <Link
            href={account.button.href}
            className="v4-site-tap inline-flex min-h-11 items-center rounded-xl bg-[color:var(--v4-ink)] px-[18px] py-3 text-[15px] font-semibold text-[color:var(--v4-ground)] no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-site-nav)]"
          >
            {account.button.label}
          </Link>
        </div>
      </nav>
    </div>
  );
}

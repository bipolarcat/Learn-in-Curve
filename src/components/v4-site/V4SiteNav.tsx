"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/Logo";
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

const buttonClass =
  "v4-site-tap inline-flex min-h-11 items-center rounded-xl bg-[color:var(--v4-ink)] px-3 py-2 text-[15px] font-semibold text-[color:var(--v4-ground)] no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-site-nav)]";

/**
 * Public site nav (LIC-256, LIC-277). Phone: one sticky row, 64px, fox,
 * wordmark, one button, menu. Desktop: one row. Hidden on `/auth`.
 */
export function V4SiteNav({ signedIn }: { signedIn: boolean }) {
  const account = v4SiteAccountLinks(signedIn);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (pathname?.startsWith("/auth")) return null;

  const brand = (
    <Link
      href={v4SiteLinks.home}
      className="inline-flex min-h-11 min-w-0 items-center gap-2 text-[color:var(--v4-ink)] no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)]"
    >
      <Logo size={32} alt="" />
      <span className="truncate font-v4-wordmark text-[18px] font-semibold tracking-[-0.02em] sm:text-[23px]">
        Learn in Curve
      </span>
    </Link>
  );

  return (
    <div
      data-v4-site
      className="sticky top-0 z-30 bg-[color:var(--v4-ground)] font-v4-body text-[color:var(--v4-ink)]"
    >
      <nav
        aria-label="Primary"
        className="flex h-16 w-full items-center justify-between gap-2 border-b border-[color:var(--v4-site-line)] bg-[color:var(--v4-site-nav)] px-3 md:hidden"
      >
        {brand}
        <div className="flex shrink-0 items-center gap-1">
          <Link href={account.button.href} className={buttonClass}>
            {account.button.label}
          </Link>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-xl text-[color:var(--v4-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)]"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </nav>
      {open ? (
        <div
          id={panelId}
          className="border-b border-[color:var(--v4-site-line)] bg-[color:var(--v4-site-nav)] px-3 py-2 md:hidden"
        >
          <div className="flex flex-col">
            {items.map((item) => (
              <Link key={item.href + item.label} className={linkClass} href={item.href}>
                {item.label}
              </Link>
            ))}
            {account.text ? (
              <Link className={linkClass} href={account.text.href}>
                {account.text.label}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="hidden px-3 pt-4 sm:px-6 md:block">
        <nav
          aria-label="Primary"
          className="mx-auto flex h-16 w-full max-w-[1200px] flex-nowrap items-center justify-between gap-3.5 rounded-[20px] border-[1.5px] border-[color:var(--v4-site-line)] bg-[color:var(--v4-site-nav)] py-2 pl-5 pr-3 shadow-[var(--v4-site-nav-shadow)]"
        >
          {brand}
          <div className="flex flex-nowrap items-center gap-x-4 lg:gap-x-6">
            {items.map((item) => (
              <Link key={item.href + item.label} className={linkClass} href={item.href}>
                {item.label}
              </Link>
            ))}
            {account.text ? (
              <Link className={linkClass} href={account.text.href}>
                {account.text.label}
              </Link>
            ) : null}
            <Link href={account.button.href} className={`${buttonClass} px-[18px] py-3`}>
              {account.button.label}
            </Link>
          </div>
        </nav>
      </div>
    </div>
  );
}

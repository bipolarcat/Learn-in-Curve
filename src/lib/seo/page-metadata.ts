import type { Metadata } from "next";

/**
 * Canonical + openGraph.url must stay in lockstep.
 *
 * Ahrefs flagged seven pages inheriting the root layout's `openGraph.url: "/"`
 * while their canonical pointed at the real path. Next merges openGraph
 * shallowly, so a child that only sets `alternates.canonical` keeps the
 * homepage og:url. Build both from the same path here so that cannot recur.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://www.learnincurve.com";

/** Absolute URL for a site path (`/contact` → `https://…/contact`). */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized === "/" ? "/" : normalized.replace(/\/+$/, "")}`;
}

type PageMetaInput = {
  /** Path only, e.g. `/contact` or `/courses/pmq-in-5-days/pricing`. */
  path: string;
  title: string;
  description: string;
  openGraph?: Metadata["openGraph"];
  twitter?: Metadata["twitter"];
  robots?: Metadata["robots"];
};

/**
 * Page metadata with matching canonical and og:url.
 * Pass extra openGraph/twitter fields to merge on top (images, type, etc.).
 */
export function pageMetadata({
  path,
  title,
  description,
  openGraph,
  twitter,
  robots,
}: PageMetaInput): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      url,
      title,
      description,
      ...openGraph,
    },
    twitter: {
      title,
      description,
      ...twitter,
    },
    ...(robots ? { robots } : {}),
  };
}

import type { NextConfig } from "next";
import { posthogProxyRewrites } from "./src/lib/analytics/posthog-hosts";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  // PostHog capture URLs use a trailing slash (`/e/`). Without this, Next
  // redirects them and the event body is dropped.
  skipTrailingSlashRedirect: true,
  /*
   * LIC-197: Next 15 streams metadata, which put <title>, description,
   * canonical, Open Graph and JSON-LD inside <body> for every user agent,
   * Googlebot included. Google ignores rel=canonical found in <body>.
   * Matching every user agent makes metadata blocking, so it is always in
   * <head>. Our metadata is static, so the cost is negligible.
   */
  htmlLimitedBots: /.*/,
  /*
   * Testing on a real phone means loading the dev server over the LAN IP, which
   * Next treats as a cross-origin request to /_next/* and warns about in the
   * overlay. Private ranges only - this never applies to a production build.
   */
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*", "*.local"],
  /**
   * Safari on LAN aggressively caches /_next/* during `next dev`, so phone
   * previews look "stuck" after CSS/JS edits. Force no-store in development
   * only - production keeps normal static caching.
   */
  async headers() {
    const manifest = [
      {
        source: "/manifest.webmanifest",
        headers: [
          {
            key: "Content-Type",
            value: "application/manifest+json; charset=utf-8",
          },
        ],
      },
    ];
    if (process.env.NODE_ENV !== "development") return manifest;
    return [
      ...manifest,
      {
        source: "/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate, max-age=0",
          },
          { key: "Pragma", value: "no-cache" },
        ],
      },
    ];
  },
  /**
   * Old PFQ subtree → `/courses/pfq-in-2-days/*`.
   * Explicit 301 (not Next's permanent:true → 308) so bookmarks and SEO update.
   * Middleware also redirects; this layer covers cases where middleware is skipped.
   */
  async rewrites() {
    return posthogProxyRewrites();
  },
  async redirects() {
    return [
      {
        // LIC-204: short shareable link for the free full PMQ mock (Mock Exam 1).
        // 307 (temporary) so the target can change later. Sign-up page sends
        // already-signed-in visitors straight on to `next`.
        source: "/pmq-mock",
        destination:
          "/auth/sign-up?next=%2Fcourses%2Fpmq-in-5-days%2Fmock%3Ftier%3Dlite%26exam%3D1&utm_source=linkedin&utm_campaign=free_mock",
        permanent: false,
      },
      {
        // The Modern PM short link (Instagram bio, LinkedIn captions) →
        // LinkedIn group. 301, any letter case, optional trailing slash.
        // Next passes the query string (UTM tags) through automatically.
        // Apex learnincurve.com forwards to www with the path kept
        // (redirect.pizza), so this covers both hosts.
        source: "/:slug([mM][oO][dD][eE][rR][nN][pP][mM]){/}?",
        destination: "https://www.linkedin.com/groups/42842570/",
        statusCode: 301 as const,
      },
      {
        // Careers page removed 2026-10-15 (no hiring planned). 301 so the
        // already-discovered URL drops out of Google cleanly.
        source: "/careers",
        destination: "/",
        statusCode: 301 as const,
      },
      {
        // Recruitment Privacy Notice removed with Careers (no hiring). Source
        // copy kept in legal/RECRUITMENT_PRIVACY_NOTICE.md if hiring restarts.
        source: "/recruitment-privacy",
        destination: "/privacy",
        statusCode: 301 as const,
      },
      {
        source: "/pfq",
        destination: "/courses/pfq-in-2-days/pricing",
        statusCode: 301 as const,
      },
      {
        source: "/pfq/:path*",
        destination: "/courses/pfq-in-2-days/:path*",
        statusCode: 301 as const,
      },
      {
        // Preserve rankings for the original free PMQ mock URL.
        source: "/free-mock-exam",
        destination: "/free-mock-exam/apm-pmq",
        statusCode: 301 as const,
      },
      {
        // Public course overviews retired - plans page is the marketing surface.
        source: "/pmq",
        destination: "/courses/pmq-in-5-days/pricing",
        statusCode: 301 as const,
      },
      {
        source: "/courses/pfq-in-2-days",
        destination: "/courses/pfq-in-2-days/pricing",
        statusCode: 301 as const,
      },
    ];
  },
};

export default nextConfig;

/**
 * Live routes for the v4 public nav and footer (LIC-256).
 * The combined plans page arrives in LIC-258. Until then, Pricing and Plans
 * open the course catalogue, which reaches both pricing pages.
 * Keep the course pricing paths in step with PMQ_PRICING_HREF and PFQ_PRICING_HREF.
 */
export const v4SiteLinks = {
  home: "/",
  freeMock: "/free-mock-exam",
  library: "/library",
  sly: "/sly",
  pricing: "/courses",
  signIn: "/auth/sign-in",
  startFree: "/auth/sign-up",
  pmq: "/courses/pmq-in-5-days/pricing",
  pfq: "/courses/pfq-in-2-days/pricing",
  pmqMock: "/free-mock-exam/apm-pmq",
  pfqMock: "/free-mock-exam/apm-pfq",
  about: "/about",
  contact: "/contact",
  terms: "/terms",
  privacy: "/privacy",
  cookies: "/cookies",
  instagram: "https://www.instagram.com/learn.in.curve/",
  linkedin: "https://www.linkedin.com/company/learn-in-curve/",
} as const;

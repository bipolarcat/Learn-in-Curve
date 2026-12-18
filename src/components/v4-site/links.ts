/**
 * Live routes for the v4 public nav and footer (LIC-256, LIC-258).
 * Pricing and Plans open PMQ plans. The PFQ chip on that page opens PFQ plans.
 * Keep the course pricing paths in step with PMQ_PRICING_HREF and PFQ_PRICING_HREF.
 */
export const v4SiteLinks = {
  home: "/",
  courses: "/courses",
  freeMock: "/free-mock-exam",
  library: "/library",
  libraryHowHard: "/library/how-hard-is-apm-pmq",
  libraryPassMark: "/library/apm-pmq-pass-mark",
  libraryExamFormat: "/library/apm-pmq-exam-format",
  libraryVsPfq: "/library/apm-pmq-vs-pfq",
  sly: "/sly",
  pricing: "/courses/pmq-in-5-days/pricing",
  signIn: "/auth/sign-in",
  startFree: "/auth/sign-up",
  pmq: "/courses/pmq-in-5-days/pricing",
  pfq: "/courses/pfq-in-2-days/pricing",
  mockMe: "/mock-me",
  pmqMock: "/free-mock-exam/apm-pmq",
  pfqMock: "/free-mock-exam/apm-pfq",
  pmpMock: "/free-mock-exam/pmp",
  about: "/about",
  contact: "/contact",
  terms: "/terms",
  privacy: "/privacy",
  cookies: "/cookies",
  instagram: "https://www.instagram.com/learn.in.curve/",
  linkedin: "https://www.linkedin.com/company/learn-in-curve/",
} as const;

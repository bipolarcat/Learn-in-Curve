import type { Metadata, Viewport } from "next";
import {
  Fraunces,
  Figtree,
  Space_Mono,
  Inter,
  Inter_Tight,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import "@/styles/v4-tokens.css";
import { GrainOverlay } from "@/components/GrainOverlay";
import { IntercomProvider } from "@/components/IntercomProvider";
import { ThemeRoutePolicy } from "@/components/ThemeRoutePolicy";
import { CookieBanner } from "@/components/CookieBanner";
import { PostHogProvider } from "@/components/PostHogProvider";
import { AttributionCapture } from "@/components/analytics/AttributionCapture";
import { CheckoutReturnNotice } from "@/components/analytics/CheckoutReturnNotice";
import { AppToaster } from "@/components/ui/toast";
import { V4RootChrome } from "@/components/v4/V4RootChrome";
import { ProLockHintHost } from "@/components/pmq/ProLockHint";
import { buildTitle } from "@/lib/seo/title";
import { ogImages, twitterImages } from "@/lib/seo/og";

/** Italic is the one accent phrase on the v4 public site (LIC-256). */
const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono",
  display: "swap",
});

/** v4 app shell fonts (LIC-217). Scoped via CSS vars; unused outside [data-v4]. */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-inter-tight",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://www.learnincurve.com";

/**
 * Sitewide Organization + WebSite structured data (SEO audit, 2026-10-15).
 * Before this, only /about carried an Organization node, and /about is not
 * indexed, so Google had nothing tying the brand name, logo, socials and
 * founder to the homepage. @ids match the ones /about uses so the graphs merge.
 */
const SITE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Learn in Curve",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.png`,
      description:
        "Exam revision for the APM PMQ and PFQ: free mock exams, structured courses and AI tutoring.",
      founder: { "@id": `${SITE_URL}/about#sim` },
      sameAs: [
        "https://www.linkedin.com/company/learn-in-curve/",
        "https://www.instagram.com/learn.in.curve/",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Learn in Curve",
      url: SITE_URL,
      inLanguage: "en-GB",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
}).replace(/</g, "\\u003c");

const ROOT_TITLE = buildTitle("APM PMQ & PFQ Exam Revision");
const ROOT_DESCRIPTION =
  "Interactive exam revision for the APM PMQ and PFQ. Free mock exams, structured courses, and AI tutoring, wherever you are on the curve.";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: ROOT_TITLE,
  description: ROOT_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Learn in Curve",
    locale: "en_GB",
    // Do not set `url` here. Next merges openGraph shallowly, so a root
    // homepage url would leak onto every child that omits openGraph.url
    // (Ahrefs LIC activation sprint, 2026-12-12). Each page sets og:url via
    // `pageMetadata()` / an explicit openGraph.url matching its canonical.
    title: ROOT_TITLE,
    description: ROOT_DESCRIPTION,
    ...ogImages(SITE_URL),
  },
  twitter: {
    title: ROOT_TITLE,
    description: ROOT_DESCRIPTION,
    ...twitterImages(SITE_URL),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-GB"
      className={`${fraunces.variable} ${figtree.variable} ${spaceMono.variable} ${inter.variable} ${interTight.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/*
          Dark Reader opt-out. The extension rewrites inline styles on every
          element before React hydrates (data-darkreader-inline-*), which both
          breaks hydration and inverts our cream/warm palette. This meta tag is
          Dark Reader's official lock (v4.9.63+) and makes it skip the site
          entirely - we already ship our own light/dark themes.
        */}
        <meta name="darkreader-lock" content="" />
        {/*
          Theme resolution, before first paint.

          Blocking and inline on purpose: anything that resolves after
          hydration shows a flash of the wrong theme on every load, and on a
          public page (always light) a dark-mode user would get a dark flash
          before it corrected.

          Reads the `lic_theme` cookie. Consults `prefers-color-scheme` only
          when the cookie is `system` (Match device, LIC-220). A missing cookie
          stays light - that fallback is what opened the dashboard dark for a
          user who had never asked (LIC-107). Middleware deletes the cookie
          whenever there is no session.

          Kept as a hand-written string rather than importing from
          theme-routes.ts because it has to run before any bundle loads; the
          route test here and `allowsDarkMode` there must be changed together.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var d=document.documentElement;function light(){d.classList.remove('dark');d.style.colorScheme='only light';}function dark(){d.classList.add('dark');d.style.colorScheme='only dark';}try{var p=location.pathname||'';if(!(/^\\/dashboard(\\/|$)/.test(p)||/^\\/courses\\/pmq-in-5-days\\/?$/.test(p)||/^\\/courses\\/pmq-in-5-days\\/lo\\/[^/]+\\/?$/.test(p)||/^\\/courses\\/pfq-in-2-days\\/?$/.test(p)||/^\\/courses\\/pfq-in-2-days\\/learn(\\/|$)/.test(p))){light();return;}var m=document.cookie.match(/(?:^|;\\s*)lic_theme=([^;]*)/);var v=m?m[1]:'';if(v==='dark'){dark();return;}if(v==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches){dark();return;}light();}catch(e){light();}})();`,
          }}
        />
        {/*
          Entrance animations must not be able to hide content (LIC-113).

          A document that loads while hidden - a link opened in a background
          tab, a browser prerender, an app switch mid-load - never advances
          `document.timeline`. Its animations sit at currentTime 0 forever, and
          any of them declared `animation-fill-mode: both` therefore pins its
          element at the *from* keyframe. The header's `header-chip-in` starts
          at `opacity: 0`, so the header controls rendered invisible and stayed
          that way until a reload that happened to occur while the tab was
          visible. That is the whole "intermittent, reload fixes it, only on
          mobile" shape: phones background documents constantly, and devtools
          emulation keeps the document visible, which is why it never
          reproduced there.

          Reproduced directly: with visibilityState 'hidden',
          document.timeline.currentTime was 0, the animation playState was
          "running" with currentTime 0, and the chip's computed opacity was 0.

          The fix is aimed exactly at that mechanism rather than at the symptom:
          while the document has never been visible, entrance animations are
          held off, so every element renders at its own base style - which is
          visible. Once the page is actually shown the class is dropped and the
          animations start and play normally, so the entrance is deferred rather
          than lost. No timeout, no forced re-render, nothing that would paper
          over a recurrence.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(document.visibilityState==='visible')return;var d=document.documentElement,c='lic-deferred-entrance';d.classList.add(c);var on=function(){if(document.visibilityState!=='visible')return;d.classList.remove(c);document.removeEventListener('visibilitychange',on);};document.addEventListener('visibilitychange',on);}catch(e){document.documentElement.classList.remove('lic-deferred-entrance');}})();`,
          }}
        />
      </head>
      {/*
        Intercom, mobile password managers and in-app browsers all decorate
        <body> with their own attributes before React hydrates, which surfaces
        as an attribute mismatch we can neither predict nor control. Same
        reasoning as the <html> opt-out above; children still hydrate normally.
      */}
      <body className="min-h-screen" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: SITE_JSON_LD }}
        />
        <ThemeRoutePolicy />
        {/*
          PostHog wraps children so route changes are visible to it. Before
          Accept it sends cookieless events only. See PostHogProvider.
        */}
        <PostHogProvider>
          <AttributionCapture />
          {/*
            Cream + dots live here so body/html can stay ink for iOS
            overscroll (Safari paints body, not html, on rubber-band).
          */}
          <div className="site-shell">
            <CheckoutReturnNotice />
            <V4RootChrome>{children}</V4RootChrome>
          </div>
        </PostHogProvider>
        <CookieBanner />
        <GrainOverlay />
        <AppToaster />
        <ProLockHintHost />
        <IntercomProvider />
      </body>
    </html>
  );
}

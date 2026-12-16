import type { Metadata } from "next";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { PWA_APPLE_TITLE, PWA_THEME_COLOR } from "@/lib/v4/pwa";

/**
 * Manifest, Apple web app tags and theme colour for flag-on routes only.
 * Flag off returns an empty metadata object so the public head stays as it is.
 * Does not set viewport keys, so the root viewport is left alone.
 */
export async function v4PwaMetadata(): Promise<Metadata> {
  const { v4App } = await resolveV4Flags();
  if (!v4App) return {};

  return {
    manifest: "/manifest.webmanifest",
    applicationName: PWA_APPLE_TITLE,
    appleWebApp: {
      capable: true,
      title: PWA_APPLE_TITLE,
      statusBarStyle: "default",
    },
    icons: {
      apple: [
        {
          url: "/pwa/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
    },
    other: {
      "mobile-web-app-capable": "yes",
      "theme-color": PWA_THEME_COLOR,
    },
  };
}

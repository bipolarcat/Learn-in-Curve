import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import {
  ANDROID_ADD_STEPS,
  IPHONE_ADD_STEPS,
  PWA_BACKGROUND_COLOR,
  PWA_HOME_PROMPT_STORAGE_KEY,
  PWA_THEME_COLOR,
  pwaPlatformFromUserAgent,
  reachedSecondStudyDay,
  shouldShowHomePrompt,
} from "../src/lib/v4/pwa.ts";

test("second study day is a streak of at least 2 on any course", () => {
  assert.equal(reachedSecondStudyDay([]), false);
  assert.equal(reachedSecondStudyDay([0]), false);
  assert.equal(reachedSecondStudyDay([1]), false);
  assert.equal(reachedSecondStudyDay([1, 0]), false);
  assert.equal(reachedSecondStudyDay([Number.NaN, 1]), false);
  assert.equal(reachedSecondStudyDay([2]), true);
  assert.equal(reachedSecondStudyDay([1, 5]), true);
});

test("dashboard prompt shows once eligible, and never after dismiss or install", () => {
  assert.equal(
    shouldShowHomePrompt({ eligible: true, dismissed: false, standalone: false }),
    true,
  );
  assert.equal(
    shouldShowHomePrompt({ eligible: false, dismissed: false, standalone: false }),
    false,
  );
  assert.equal(
    shouldShowHomePrompt({ eligible: true, dismissed: true, standalone: false }),
    false,
  );
  assert.equal(
    shouldShowHomePrompt({ eligible: true, dismissed: false, standalone: true }),
    false,
  );
});

test("platform steps cover iPhone and Android", () => {
  assert.equal(pwaPlatformFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "ios");
  assert.equal(pwaPlatformFromUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), "ios");
  assert.equal(pwaPlatformFromUserAgent("Mozilla/5.0", 5, "MacIntel"), "ios");
  assert.equal(pwaPlatformFromUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8)"), "android");
  assert.equal(pwaPlatformFromUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"), "other");
  assert.ok(IPHONE_ADD_STEPS.some((step) => step.includes("Safari")));
  assert.ok(IPHONE_ADD_STEPS.some((step) => step.includes("Add to Home Screen")));
  assert.ok(ANDROID_ADD_STEPS.some((step) => step.includes("Chrome")));
  assert.ok(ANDROID_ADD_STEPS.some((step) => step.includes("Add to Home screen")));
  assert.equal(PWA_HOME_PROMPT_STORAGE_KEY, "lic-pwa-home-prompt");
});

test("manifest opens the dashboard standalone in the v4 palette", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal(manifest.name, "Learn in Curve");
  assert.equal(manifest.start_url, "/dashboard");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.background_color, PWA_BACKGROUND_COLOR);
  assert.equal(manifest.theme_color, PWA_THEME_COLOR);
  assert.equal(manifest.theme_color, "#0F3A27");
  assert.equal(manifest.background_color, "#FAFAF7");
  assert.equal(manifest.prefer_related_applications, false);
  const sizes = manifest.icons.map((icon) => `${icon.sizes}:${icon.purpose}`);
  assert.ok(sizes.includes("192x192:any"));
  assert.ok(sizes.includes("512x512:any"));
  assert.ok(sizes.includes("192x192:maskable"));
  assert.ok(sizes.includes("512x512:maskable"));
  for (const icon of manifest.icons) {
    const file = `public${icon.src}`;
    assert.ok(statSync(file).size > 500, file);
  }
  assert.ok(statSync("public/pwa/apple-touch-icon.png").size > 500);
});

test("service worker is an offline shell, not a cache of the live site", () => {
  const sw = readFileSync("public/sw.js", "utf8");
  assert.match(sw, /addEventListener\(\s*"fetch"/);
  assert.match(sw, /request\.mode !== "navigate"/);
  assert.match(sw, /offline\.html/);
  assert.doesNotMatch(sw, /cache\.addAll\(\s*\[/);
  const offline = readFileSync("public/offline.html", "utf8");
  assert.match(offline, /#0F3A27/);
  assert.match(offline, /#FAFAF7/);
  assert.match(offline, /You are offline/);
  assert.match(offline, /href="\/dashboard"/);
});

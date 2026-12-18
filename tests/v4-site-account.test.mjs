/**
 * LIC-263: signed-in v4 public nav and footer labels.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { v4SiteAccountLinks } from "../src/lib/v4/site-account.ts";

const root = new URL("..", import.meta.url);

function read(path) {
  return readFileSync(new URL(path, root), "utf8");
}

test("signed out keeps Sign in and Start free", () => {
  assert.deepEqual(v4SiteAccountLinks(false), {
    text: { href: "/auth/sign-in", label: "Sign in" },
    button: { href: "/auth/sign-up", label: "Start free" },
  });
});

test("signed in swaps both actions to the dashboard", () => {
  const links = v4SiteAccountLinks(true);
  assert.deepEqual(links, {
    text: { href: "/dashboard", label: "Dashboard" },
    button: { href: "/dashboard", label: "Continue learning" },
  });
  assert.equal(links.text.href, links.button.href);
});

test("layouts pass the server session into the v4 nav and footer", () => {
  const site = read("src/app/(site)/layout.tsx");
  const courses = read("src/app/courses/layout.tsx");
  const nav = read("src/components/v4-site/V4SiteNav.tsx");
  const footer = read("src/components/v4-site/V4SiteFooter.tsx");
  const account = read("src/lib/v4/site-account.ts");

  for (const source of [site, courses]) {
    assert.match(source, /<V4SiteNav signedIn=\{Boolean\(user\)\}/);
    assert.match(source, /<V4SiteFooter signedIn=\{Boolean\(user\)\}/);
    assert.match(source, /getCurrentUser/);
  }
  assert.match(nav, /v4SiteAccountLinks\(signedIn\)/);
  assert.match(footer, /v4SiteAccountLinks\(signedIn\)/);
  assert.doesNotMatch(nav, /£\d/);
  assert.doesNotMatch(footer, /£\d/);
  for (const source of [nav, footer, account]) {
    assert.equal(source.includes("\u2014"), false);
    assert.equal(source.includes("\u2013"), false);
  }
});

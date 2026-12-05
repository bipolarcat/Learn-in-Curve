import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const pmqActions = readFileSync(
  new URL("../src/lib/pmq/actions.ts", import.meta.url),
  "utf8",
);
const pfqCheckout = readFileSync(
  new URL("../src/lib/pfq/checkout.ts", import.meta.url),
  "utf8",
);

test("PMQ checkout paths define test-mode fixed Stripe Price ID env vars", () => {
  assert.ok(pmqActions.includes("STRIPE_PMQ_PRO_PRICE_ID_TEST"));
  assert.ok(pmqActions.includes("STRIPE_PMQ_AI_PRO_PRICE_ID_TEST"));
  assert.ok(pmqActions.includes("STRIPE_PMQ_AI_PRO_UPGRADE_PRICE_ID_TEST"));
  assert.ok(pmqActions.includes("STRIPE_PMQ_SLY_SOLO_PRICE_ID_TEST"));
});

test("Sly Solo checkout has explicit live Price ID config key", () => {
  assert.ok(pmqActions.includes("STRIPE_PMQ_SLY_SOLO_PRICE_ID"));
});

test("Live mode fails closed when required fixed Stripe Price IDs are missing", () => {
  assert.ok(
    pmqActions.includes("live Stripe Price ID is not configured."),
    "PMQ actions should fail closed in live mode when Stripe Price ID is missing",
  );
  assert.ok(
    pfqCheckout.includes("PFQ Pro live Stripe Price ID is not configured."),
    "PFQ checkout should fail closed in live mode when Stripe Price ID is missing",
  );
});

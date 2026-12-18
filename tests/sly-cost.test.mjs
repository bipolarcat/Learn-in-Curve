import assert from "node:assert/strict";
import test from "node:test";
import {
  allowanceLowShare,
  estimateSlyCostGbp,
  SLY_DAILY_ALERT_GBP,
  SLY_INPUT_USD_PER_M,
  SLY_OUTPUT_USD_PER_M,
  SLY_USD_PER_GBP,
} from "../src/lib/sly/cost-config.ts";
import { slyEventsAllowed } from "../src/lib/sly/analytics-consent.ts";

test("estimateSlyCostGbp uses the flash rates and rounds to 6 places", () => {
  assert.equal(estimateSlyCostGbp(0, 0), 0);
  assert.equal(estimateSlyCostGbp(-5, Number.NaN), 0);
  const usd =
    (1_000_000 * SLY_INPUT_USD_PER_M + 400 * SLY_OUTPUT_USD_PER_M) / 1_000_000;
  const expected = Math.round((usd / SLY_USD_PER_GBP) * 1_000_000) / 1_000_000;
  assert.equal(estimateSlyCostGbp(1_000_000, 400), expected);
  assert.equal(SLY_DAILY_ALERT_GBP, 0.5);
});

test("allowance low fires once when remaining share crosses 20 percent", () => {
  assert.equal(allowanceLowShare(null, 20), 0.2);
  assert.equal(allowanceLowShare(null, 8.4), 0.08);
  assert.equal(allowanceLowShare(40, 19), 0.19);
  assert.equal(allowanceLowShare(20, 10), null);
  assert.equal(allowanceLowShare(null, 21), null);
  assert.equal(allowanceLowShare(50, null), null);
});

test("sly events need analytics consent", () => {
  assert.equal(slyEventsAllowed("granted"), true);
  assert.equal(slyEventsAllowed("denied"), false);
  assert.equal(slyEventsAllowed("unset"), false);
});

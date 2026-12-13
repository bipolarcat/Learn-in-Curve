import assert from "node:assert/strict";
import test from "node:test";
import { loNumberFromLabel } from "../src/lib/pmq/lo-number.ts";

test("LO9 form maps to 9", () => {
  assert.equal(loNumberFromLabel("LO9"), 9);
  assert.equal(loNumberFromLabel("lo9"), 9);
  assert.equal(loNumberFromLabel("LO 12"), 12);
});

test("criteria list form maps to leading integer", () => {
  assert.equal(loNumberFromLabel("9a, 9b"), 9);
  assert.equal(loNumberFromLabel("12a"), 12);
  assert.equal(loNumberFromLabel("1a, 1b, 1c"), 1);
});

test("bad values return null", () => {
  assert.equal(loNumberFromLabel(""), null);
  assert.equal(loNumberFromLabel("   "), null);
  assert.equal(loNumberFromLabel(null), null);
  assert.equal(loNumberFromLabel(undefined), null);
  assert.equal(loNumberFromLabel("LOx"), null);
  assert.equal(loNumberFromLabel("none"), null);
  assert.equal(loNumberFromLabel("0"), null);
  assert.equal(loNumberFromLabel("25"), null);
  assert.equal(loNumberFromLabel("LO25"), null);
});

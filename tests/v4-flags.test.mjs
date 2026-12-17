import assert from "node:assert/strict";
import test from "node:test";
import {
  isV4App,
  isV4Mock,
  isV4Sly,
  v4SlyPossiblyOn,
  daysUntilExamDate,
} from "../src/lib/v4/flags.ts";

const USER = { id: "user-allow" };
const OTHER = { id: "user-other" };

function cookieStore(map = {}) {
  return {
    get(name) {
      const value = map[name];
      return value == null ? undefined : { value: String(value) };
    },
  };
}

const NOW = new Date("2026-12-13T12:00:00");

test("allowlisted user gets v4 even when default is off", () => {
  const env = { V4_APP_USER_IDS: "user-allow", V4_APP_DEFAULT: "off" };
  assert.equal(isV4App(USER, null, cookieStore(), env, NOW), true);
  assert.equal(isV4App(OTHER, null, cookieStore(), env, NOW), false);
});

test("default off: non-allowlisted stays on old UI", () => {
  const env = { V4_APP_DEFAULT: "off" };
  assert.equal(isV4App(OTHER, null, cookieStore(), env, NOW), false);
});

test("default on: non-allowlisted gets v4 when not in exam week", () => {
  const env = { V4_APP_DEFAULT: "on" };
  assert.equal(
    isV4App(OTHER, { target_exam_date: "2026-12-31" }, cookieStore(), env, NOW),
    true,
  );
});

test("exam within 7 days blocks v4 when default on and no opt-in", () => {
  const env = { V4_APP_DEFAULT: "on" };
  const profile = { target_exam_date: "2026-12-16" }; // 3 days out
  assert.equal(daysUntilExamDate(profile.target_exam_date, NOW), 3);
  assert.equal(isV4App(OTHER, profile, cookieStore(), env, NOW), false);
});

test("exam within 7 days allows v4 when opt-in cookie is set", () => {
  const env = { V4_APP_DEFAULT: "on" };
  const profile = { target_exam_date: "2026-12-16" };
  assert.equal(
    isV4App(OTHER, profile, cookieStore({ lic_v4_optin: "1" }), env, NOW),
    true,
  );
});

test("allowlisted user skips exam-week guard", () => {
  const env = {
    V4_APP_USER_IDS: "user-allow",
    V4_APP_DEFAULT: "on",
  };
  const profile = { target_exam_date: "2026-12-14" };
  assert.equal(isV4App(USER, profile, cookieStore(), env, NOW), true);
});

test("signed-out user never gets v4", () => {
  const env = { V4_APP_DEFAULT: "on", V4_APP_USER_IDS: "user-allow" };
  assert.equal(isV4App(null, null, cookieStore(), env, NOW), false);
});

test("v4_mock without v4_app returns false", () => {
  const env = {
    V4_APP_DEFAULT: "off",
    V4_MOCK_DEFAULT: "on",
    V4_MOCK_USER_IDS: "user-other",
  };
  assert.equal(isV4Mock(OTHER, null, cookieStore(), env, NOW), false);
});

test("v4_mock allowlist works only when v4_app is also true", () => {
  const env = {
    V4_APP_USER_IDS: "user-allow",
    V4_APP_DEFAULT: "off",
    V4_MOCK_USER_IDS: "user-allow",
    V4_MOCK_DEFAULT: "off",
  };
  assert.equal(isV4Mock(USER, null, cookieStore(), env, NOW), true);
  assert.equal(isV4Mock(OTHER, null, cookieStore(), env, NOW), false);
});

test("v4_sly default off is not possibly on", () => {
  const env = { V4_SLY_DEFAULT: "off" };
  assert.equal(v4SlyPossiblyOn(OTHER.id, env), false);
  assert.equal(v4SlyPossiblyOn(null, env), false);
});

test("v4_sly without v4_app returns false", () => {
  const env = {
    V4_APP_DEFAULT: "off",
    V4_SLY_DEFAULT: "on",
    V4_SLY_USER_IDS: "user-other",
  };
  assert.equal(isV4Sly(OTHER, null, cookieStore(), env, NOW), false);
});

test("v4_sly allowlist works only when v4_app is also true", () => {
  const env = {
    V4_APP_USER_IDS: "user-allow",
    V4_APP_DEFAULT: "off",
    V4_SLY_USER_IDS: "user-allow",
    V4_SLY_DEFAULT: "off",
  };
  assert.equal(v4SlyPossiblyOn(USER.id, env), true);
  assert.equal(isV4Sly(USER, null, cookieStore(), env, NOW), true);
  assert.equal(isV4Sly(OTHER, null, cookieStore(), env, NOW), false);
});

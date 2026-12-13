import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest, NextResponse } from "next/server";
import { ACTIVE_COURSE_COOKIE } from "../src/lib/v4/active-course.ts";
import { applySessionAndActiveCourse } from "../middleware.ts";
import {
  LIC_PATHNAME_HEADER,
} from "../src/lib/v4/active-course-middleware.ts";

function cookieHeader(response) {
  const getSetCookie = response.headers.getSetCookie?.bind(response.headers);
  if (typeof getSetCookie === "function") return getSetCookie().join("\n");
  return response.headers.get("set-cookie") ?? "";
}

test("middleware sets lic_active_course on a PMQ lesson request", async () => {
  const request = new NextRequest(
    "http://localhost/courses/pmq-in-5-days/lo/6",
    { headers: { cookie: `${ACTIVE_COURSE_COOKIE}=pfq-in-2-days` } },
  );
  const passthrough = async (req) => NextResponse.next({ request: req });
  const response = await applySessionAndActiveCourse(request, passthrough);
  assert.match(cookieHeader(response), /lic_active_course=pmq-in-5-days/);
});

test("tagged request forwards x-lic-pathname for the server render", async () => {
  const request = new NextRequest(
    "http://localhost/courses/pfq-in-2-days/learn/1",
  );
  let seen = "";
  const passthrough = async (req) => {
    seen = req.headers.get(LIC_PATHNAME_HEADER) ?? "";
    return NextResponse.next({ request: req });
  };
  await applySessionAndActiveCourse(request, passthrough);
  assert.equal(seen, "/courses/pfq-in-2-days/learn/1");
});

test("dashboard paths do not set the active-course cookie", async () => {
  const request = new NextRequest("http://localhost/dashboard");
  const passthrough = async (req) => NextResponse.next({ request: req });
  const response = await applySessionAndActiveCourse(request, passthrough);
  assert.equal(cookieHeader(response).includes("lic_active_course="), false);
});

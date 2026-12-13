import { NextRequest, NextResponse } from "next/server";
import {
  ACTIVE_COURSE_COOKIE,
  ACTIVE_COURSE_COOKIE_MAX_AGE,
  courseSlugFromPathname,
  LIC_PATHNAME_HEADER,
} from "@/lib/v4/active-course";

export { LIC_PATHNAME_HEADER };

/**
 * Tag the request with the pathname and set `lic_active_course` on both the
 * request (this render) and the response (the browser). Must run on the
 * response `updateSession` returns, after any `setAll` rebuild.
 */
export function applyActiveCourseCookie(
  request: NextRequest,
  response: NextResponse,
): NextResponse {
  const pathname = request.nextUrl.pathname;
  const pathCourse = courseSlugFromPathname(pathname);
  if (!pathCourse) return response;

  response.cookies.set(ACTIVE_COURSE_COOKIE, pathCourse, {
    path: "/",
    maxAge: ACTIVE_COURSE_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  return response;
}

export function requestWithPathnameHeader(request: NextRequest): NextRequest {
  const headers = new Headers(request.headers);
  headers.set(LIC_PATHNAME_HEADER, request.nextUrl.pathname);
  const tagged = new NextRequest(request, { headers });
  const pathCourse = courseSlugFromPathname(request.nextUrl.pathname);
  if (pathCourse) {
    tagged.cookies.set(ACTIVE_COURSE_COOKIE, pathCourse);
  }
  return tagged;
}

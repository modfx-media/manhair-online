import { NextResponse, type NextRequest } from "next/server";

const DRAFT_COOKIE = "__prerender_bypass";
const DRAFT_OFF_PARAM = "cms_draft";
const NEVER_REWRITTEN = ["/api", "/admin", "/next", "/book", "/_next"];

/**
 * Preview requests (the draft-mode bypass cookie) go to the dynamic
 * `/next/draft/[[...path]]` route. Public URLs keep serving the static or ISR
 * copy, so draft mode never makes a public page dynamic.
 */
export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  if (!request.cookies.has(DRAFT_COOKIE)) return NextResponse.next();
  if (request.nextUrl.searchParams.get(DRAFT_OFF_PARAM) === "off") return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (NEVER_REWRITTEN.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = `/next/draft${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};

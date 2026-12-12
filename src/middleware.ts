import { NextRequest, NextResponse } from "next/server";

const BLOCKED_PROBE_PATHS = [
  "/wp-admin",
  "/wp-login.php",
  "/.env",
  "/env",
];

export function middleware(request: NextRequest) {
  const lower = request.nextUrl.pathname.toLowerCase();
  if (BLOCKED_PROBE_PATHS.some((p) => lower === p || lower.startsWith(`${p}/`))) {
    return NextResponse.rewrite(new URL("/404-not-found", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"],
};

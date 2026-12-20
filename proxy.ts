import { NextRequest, NextResponse } from "next/server";

export function proxy(req: NextRequest) {
  const sessionToken = req.cookies.get("session")?.value;

  if (!sessionToken) {
    const loginUrl = new URL("/login", req.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/super-admin/:path*", "/admin/:path*", "/mentor/:path*", "/student/:path*"],
};

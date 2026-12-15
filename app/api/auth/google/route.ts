import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";

function getBaseUrl(req: Request): string {
  const reqUrl = new URL(req.url);
  if (reqUrl.hostname === "localhost" || reqUrl.hostname === "127.0.0.1") {
    return reqUrl.origin;
  }
  const configured = process.env.WEB_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return reqUrl.origin;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode") === "setup-admin" ? "setup-admin" : "login";
  const rawCollegeSid = searchParams.get("collegeSid")?.trim() || null;
  const baseUrl = getBaseUrl(req);

  const fallbackPath =
    mode === "setup-admin" && rawCollegeSid
      ? `/register/setup-admin?CollegeSID=${encodeURIComponent(rawCollegeSid)}`
      : "/login";

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    const errUrl = new URL(fallbackPath, baseUrl);
    errUrl.searchParams.set(
      "error",
      "Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env."
    );
    return NextResponse.redirect(errUrl);
  }

  let collegeSid: string | null = null;
  if (mode === "setup-admin") {
    if (!isValidSID(rawCollegeSid, SchemaCodes.College)) {
      const errUrl = new URL("/register", baseUrl);
      errUrl.searchParams.set("error", "Invalid college registration link.");
      return NextResponse.redirect(errUrl);
    }

    const setupToken = (await cookies()).get("setup_admin_token")?.value;
    if (!setupToken) {
      const errUrl = new URL(fallbackPath, baseUrl);
      errUrl.searchParams.set(
        "error",
        "Missing college registration session. Please register your college first."
      );
      return NextResponse.redirect(errUrl);
    }
    collegeSid = rawCollegeSid;
  }

  const state = crypto.randomBytes(24).toString("hex");
  const cookieStore = await cookies();
  cookieStore.set(
    "google_oauth_state",
    JSON.stringify({ state, mode, collegeSid }),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 10,
    }
  );

  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", clientId);
  googleAuthUrl.searchParams.set("redirect_uri", `${baseUrl}/api/auth/google/callback`);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("state", state);
  googleAuthUrl.searchParams.set("prompt", "select_account");

  return NextResponse.redirect(googleAuthUrl);
}

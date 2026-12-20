import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { sendGoogleAdminWelcomeEmail } from "@/app/lib/adminmail";
import {
  AccountStatusIds,
  ActivityStatusIds,
  RoleCodeById,
  RoleIds,
  SchemaCodes,
  generateUniqueSID,
  hashToken,
  verifySetupAdminToken,
} from "@/app/lib/schemaCodes";

interface OAuthStateCookie {
  state: string;
  mode: "login" | "setup-admin";
  collegeSid: string | null;
}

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

function redirectWithError(baseUrl: string, path: string, message: string) {
  const url = new URL(path, baseUrl);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

function getDashboardPath(role: string): string {
  if (role === "SUPER_ADMIN") return "/super-admin/dashboard";
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "MENTOR") return "/mentor/dashboard";
  if (role === "STUDENT") return "/student/dashboard";
  return "/login";
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");
  const baseUrl = getBaseUrl(req);

  const cookieStore = await cookies();
  const rawStateCookie = cookieStore.get("google_oauth_state")?.value;
  cookieStore.delete("google_oauth_state");

  let parsedState: OAuthStateCookie | null = null;
  if (rawStateCookie) {
    try {
      parsedState = JSON.parse(rawStateCookie) as OAuthStateCookie;
    } catch {
      parsedState = null;
    }
  }

  const fallbackPath =
    parsedState?.mode === "setup-admin" && parsedState.collegeSid
      ? `/register/setup-admin?CollegeSID=${encodeURIComponent(parsedState.collegeSid)}`
      : "/login";

  if (oauthError) {
    return redirectWithError(baseUrl, fallbackPath, "Google sign-in was cancelled or denied.");
  }

  if (!code || !state || !parsedState || parsedState.state !== state) {
    return redirectWithError(baseUrl, fallbackPath, "Invalid or expired Google sign-in state.");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return redirectWithError(baseUrl, fallbackPath, "Google Sign-In is not configured.");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${baseUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = (await tokenRes.json().catch(() => null)) as {
      access_token?: string;
    } | null;

    if (!tokenRes.ok || !tokenData?.access_token) {
      return redirectWithError(baseUrl, fallbackPath, "Failed to authenticate with Google.");
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const profile = (await userInfoRes.json().catch(() => null)) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      hd?: string;
    } | null;

    if (!userInfoRes.ok || !profile?.sub || !profile?.email || !profile.email_verified) {
      return redirectWithError(
        baseUrl,
        fallbackPath,
        "Your Google account email is missing or not verified."
      );
    }

    const googleSub = profile.sub.trim();
    const email = profile.email.trim().toLowerCase();
    const isGoogleManagedEmail =
      email.endsWith("@gmail.com") ||
      email.endsWith("@googlemail.com") ||
      Boolean(profile.hd);
    const displayName = (profile.name || email.split("@")[0]).trim().slice(0, 100);

    if (parsedState.mode === "setup-admin") {
      const collegeSid = parsedState.collegeSid;
      const setupToken = cookieStore.get("setup_admin_token")?.value;

      if (!collegeSid || !setupToken || !verifySetupAdminToken(setupToken, collegeSid)) {
        return redirectWithError(
          baseUrl,
          fallbackPath,
          "Missing or expired college registration session."
        );
      }

      const sessionToken = crypto.randomUUID();

      const txResult = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT "CollegeID" FROM "Colleges" WHERE "CollegeSID" = ${collegeSid} FOR UPDATE`;

        const college = await tx.colleges.findUnique({
          where: { CollegeSID: collegeSid },
        });
        if (!college) {
          return { error: "Invalid college." };
        }

        const existingAdmin = await tx.users.findFirst({
          where: { CollegeID: college.CollegeID, RoleID: RoleIds.ADMIN },
        });
        if (existingAdmin) {
          return { error: "An admin account already exists for this college." };
        }

        const existingEmail = await tx.users.findUnique({
          where: { Email: email },
        });
        if (existingEmail) {
          return {
            error: "This email is already registered. Please use a different Google account.",
          };
        }

        const admin = await tx.users.create({
          data: {
            UserSID: generateUniqueSID(SchemaCodes.User),
            Name: displayName,
            Email: email,
            RoleID: RoleIds.ADMIN,
            CollegeID: college.CollegeID,
            AccountStatusID: AccountStatusIds.ACTIVE,
            EmailVerified: 1,
            UserGoogleAccount: {
              create: {
                UserGoogleAccountSID: generateUniqueSID(SchemaCodes.UserGoogleAccount),
                GoogleSub: googleSub,
              },
            },
          },
        });

        await tx.userSessions.create({
          data: {
            SessionSID: generateUniqueSID(SchemaCodes.UserSession),
            TokenHash: hashToken(sessionToken),
            UserID: admin.UserID,
            ExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
          },
        });

        return { admin, collegeName: college.CollegeName };
      });

      if ("error" in txResult && txResult.error) {
        return redirectWithError(baseUrl, fallbackPath, txResult.error);
      }

      if ("collegeName" in txResult && txResult.collegeName) {
        try {
          await sendGoogleAdminWelcomeEmail(
            email,
            displayName,
            txResult.collegeName,
            baseUrl
          );
        } catch (mailErr) {
          console.error("Failed sending Google admin welcome email:", mailErr);
        }
      }

      cookieStore.delete("setup_admin_token");
      cookieStore.set("session", sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });

      return NextResponse.redirect(new URL("/admin/dashboard", baseUrl));
    }

    // Login mode: match by GoogleSub first, then by verified college Email
    const googleLink = await prisma.userGoogleAccounts.findUnique({
      where: { GoogleSub: googleSub },
      include: {
        User: {
          include: {
            Student: { select: { ActivityStatusID: true } },
            UserGoogleAccount: { select: { GoogleSub: true } },
          },
        },
      },
    });

    let user = googleLink?.User ?? null;

    if (!user) {
      user = await prisma.users.findFirst({
        where: { Email: { equals: email, mode: "insensitive" } },
        include: {
          Student: { select: { ActivityStatusID: true } },
          UserGoogleAccount: { select: { GoogleSub: true } },
        },
      });
    }

    if (!user) {
      return redirectWithError(
        baseUrl,
        "/login",
        "No account found for this Google email. Ask your college admin to add you, or register your college."
      );
    }

    const isInactiveStudent =
      user.RoleID === RoleIds.STUDENT &&
      user.Student?.ActivityStatusID === ActivityStatusIds.INACTIVE;

    if (user.AccountStatusID === AccountStatusIds.SUSPENDED || isInactiveStudent) {
      return redirectWithError(
        baseUrl,
        "/login",
        "Your account is inactive or suspended. Please contact your administrator."
      );
    }

    const linkedSub = user.UserGoogleAccount?.GoogleSub;
    if (linkedSub && linkedSub !== googleSub) {
      return redirectWithError(
        baseUrl,
        "/login",
        "This account is already linked to a different Google account."
      );
    }

    if (!linkedSub && !isGoogleManagedEmail && user.EmailVerified !== 1) {
      return redirectWithError(
        baseUrl,
        "/login",
        "Please verify your email once using Email OTP before linking Google Sign-In."
      );
    }

    const sessionToken = crypto.randomUUID();
    await prisma.$transaction(async (tx) => {
      if (
        user.EmailVerified !== 1 ||
        user.AccountStatusID !== AccountStatusIds.ACTIVE
      ) {
        await tx.users.update({
          where: { UserID: user.UserID },
          data: {
            AccountStatusID: AccountStatusIds.ACTIVE,
            EmailVerified: 1,
          },
        });
      }

      if (!linkedSub) {
        await tx.userGoogleAccounts.create({
          data: {
            UserGoogleAccountSID: generateUniqueSID(SchemaCodes.UserGoogleAccount),
            UserID: user.UserID,
            GoogleSub: googleSub,
          },
        });
      }

      await tx.userSessions.create({
        data: {
          SessionSID: generateUniqueSID(SchemaCodes.UserSession),
          TokenHash: hashToken(sessionToken),
          UserID: user.UserID,
          ExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        },
      });
    });

    cookieStore.set("session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return NextResponse.redirect(
      new URL(getDashboardPath(RoleCodeById[user.RoleID]), baseUrl)
    );
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return redirectWithError(
      baseUrl,
      fallbackPath,
      "Something went wrong during Google sign-in. Please try again."
    );
  }
}

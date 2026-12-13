import crypto from "crypto";
import bcrypt from "bcrypt";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { sendGoogleAdminWelcomeEmail } from "@/app/lib/adminmail";

interface OAuthStateCookie {
  state: string;
  mode: "login" | "setup-admin";
  collegeId: number | null;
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
    parsedState?.mode === "setup-admin" && parsedState.collegeId
      ? `/register/setup-admin?CollegeID=${parsedState.collegeId}`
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
    const email = profile.email.trim();
    const lowerEmail = email.toLowerCase();
    const isGoogleManagedEmail =
      lowerEmail.endsWith("@gmail.com") ||
      lowerEmail.endsWith("@googlemail.com") ||
      Boolean(profile.hd);
    const displayName = (profile.name || email.split("@")[0]).trim().slice(0, 100);

    if (parsedState.mode === "setup-admin") {
      const collegeId = parsedState.collegeId;
      const setupToken = cookieStore.get("setup_admin_token")?.value;

      if (!collegeId || !setupToken) {
        return redirectWithError(
          baseUrl,
          fallbackPath,
          "Missing or expired college registration session."
        );
      }

      const unusablePasswordHash = await bcrypt.hash(
        crypto.randomBytes(32).toString("hex"),
        10
      );
      const sessionToken = crypto.randomUUID();

      const txResult = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT "CollegeID" FROM "college" WHERE "CollegeID" = ${collegeId} FOR UPDATE`;

        const college = await tx.college.findUnique({
          where: { CollegeID: collegeId },
        });
        if (!college) {
          return { error: "Invalid college." };
        }

        const claimed = await tx.passwordresettoken.deleteMany({
          where: {
            email: `setup-admin:${collegeId}`,
            token: setupToken,
            expiresAt: { gt: new Date() },
          },
        });
        if (claimed.count === 0) {
          return { error: "Invalid or expired registration session." };
        }

        const existingAdmin = await tx.users.findFirst({
          where: { CollegeID: collegeId, Role: "ADMIN" },
        });
        if (existingAdmin) {
          return { error: "An admin account already exists for this college." };
        }

        const existingEmail = await tx.users.findUnique({
          where: { Email: email },
        });
        if (existingEmail) {
          return { error: "This email is already registered. Please use a different Google account." };
        }

        const admin = await tx.users.create({
          data: {
            Name: displayName,
            Email: email,
            PasswordHash: unusablePasswordHash,
            Role: "ADMIN",
            CollegeID: collegeId,
            AccountStatus: "ACTIVE",
            GoogleSub: googleSub,
            EmailVerified: true,
          },
        });

        await tx.usersession.create({
          data: {
            token: sessionToken,
            userId: admin.UserID,
            expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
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
    let user = await prisma.users.findUnique({
      where: { GoogleSub: googleSub },
      include: {
        student: { select: { Status: true } },
      },
    });

    if (!user) {
      user = await prisma.users.findFirst({
        where: { Email: { equals: email, mode: "insensitive" } },
        include: {
          student: { select: { Status: true } },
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
      user.Role === "STUDENT" && user.student.some((s) => s.Status === false);

    if (
      user.IsActive === false ||
      user.AccountStatus === "SUSPENDED" ||
      isInactiveStudent
    ) {
      return redirectWithError(
        baseUrl,
        "/login",
        "Your account is inactive or suspended. Please contact your administrator."
      );
    }

    if (user.GoogleSub && user.GoogleSub !== googleSub) {
      return redirectWithError(
        baseUrl,
        "/login",
        "This account is already linked to a different Google account."
      );
    }

    // For Google accounts using third-party email addresses Google doesn't manage,
    // require prior email verification (e.g. via Email OTP) before linking GoogleSub.
    if (!user.GoogleSub && !isGoogleManagedEmail && !user.EmailVerified) {
      return redirectWithError(
        baseUrl,
        "/login",
        "Please verify your email once using Email OTP before linking Google Sign-In."
      );
    }

    const sessionToken = crypto.randomUUID();
    await prisma.$transaction(async (tx) => {
      if (!user.EmailVerified || user.GoogleSub !== googleSub || user.AccountStatus !== "ACTIVE") {
        await tx.users.update({
          where: { UserID: user.UserID },
          data: {
            GoogleSub: googleSub,
            AccountStatus: "ACTIVE",
            EmailVerified: true,
            EmailVerifyToken: null,
            EmailVerifyExpiry: null,
          },
        });
      }

      await tx.usersession.create({
        data: {
          token: sessionToken,
          userId: user.UserID,
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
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

    return NextResponse.redirect(new URL(getDashboardPath(user.Role), baseUrl));
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return redirectWithError(
      baseUrl,
      fallbackPath,
      "Something went wrong during Google sign-in. Please try again."
    );
  }
}

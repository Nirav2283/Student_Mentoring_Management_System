import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { emailSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { checkRateLimit, getClientIp } from "@/app/lib/rateLimit";
import { OTP_MAX_ATTEMPTS, verifyOtpHash } from "@/app/lib/otp";
import {
  AccountStatusIds,
  ActivityStatusIds,
  RoleCodeById,
  RoleIds,
  SchemaCodes,
  generateUniqueSID,
  hashToken,
} from "@/app/lib/schemaCodes";

const VerifyOtpSchema = z.object({
  email: emailSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter a valid 6-digit OTP."),
});

function getDashboardPath(role: string): string {
  if (role === "SUPER_ADMIN") return "/super-admin/dashboard";
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "MENTOR") return "/mentor/dashboard";
  if (role === "STUDENT") return "/student/dashboard";
  return "/login";
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`otp-verify-ip:${ip}`, 30, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { success: false, message: "Too many verification attempts. Please try again later." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = VerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const otp = parsed.data.otp.trim();

    const user = await prisma.users.findFirst({
      where: { Email: { equals: email, mode: "insensitive" } },
      include: {
        Student: { select: { ActivityStatusID: true } },
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Invalid or expired OTP." },
        { status: 400 }
      );
    }

    const isInactiveStudent =
      user.RoleID === RoleIds.STUDENT &&
      user.Student?.ActivityStatusID === ActivityStatusIds.INACTIVE;

    if (user.AccountStatusID === AccountStatusIds.SUSPENDED || isInactiveStudent) {
      return NextResponse.json(
        {
          success: false,
          message: "Your account is inactive or suspended. Please contact your administrator.",
        },
        { status: 403 }
      );
    }

    const now = new Date();
    const otpRecord = await prisma.loginOtps.findFirst({
      where: {
        UserID: user.UserID,
        ConsumedAt: null,
      },
      orderBy: { CreatedAt: "desc" },
    });

    if (!otpRecord || otpRecord.ExpiresAt <= now) {
      return NextResponse.json(
        { success: false, message: "OTP has expired. Please request a new code." },
        { status: 400 }
      );
    }

    if (otpRecord.Attempts >= OTP_MAX_ATTEMPTS) {
      await prisma.loginOtps.update({
        where: { OtpID: otpRecord.OtpID },
        data: { ConsumedAt: now },
      });
      return NextResponse.json(
        {
          success: false,
          message: "Maximum verification attempts exceeded. Please request a new OTP.",
        },
        { status: 429 }
      );
    }

    const isValid = verifyOtpHash(user.Email, otp, otpRecord.OtpHash);
    if (!isValid) {
      const nextAttempts = otpRecord.Attempts + 1;
      await prisma.loginOtps.update({
        where: { OtpID: otpRecord.OtpID },
        data: {
          Attempts: nextAttempts,
          ...(nextAttempts >= OTP_MAX_ATTEMPTS ? { ConsumedAt: now } : {}),
        },
      });

      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
      return NextResponse.json(
        {
          success: false,
          message:
            remaining > 0
              ? `Invalid OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
              : "Maximum verification attempts exceeded. Please request a new OTP.",
        },
        { status: 400 }
      );
    }

    const sessionToken = crypto.randomUUID();
    await prisma.$transaction(async (tx) => {
      await tx.loginOtps.update({
        where: { OtpID: otpRecord.OtpID },
        data: { ConsumedAt: now },
      });

      await tx.users.update({
        where: { UserID: user.UserID },
        data: {
          AccountStatusID: AccountStatusIds.ACTIVE,
          EmailVerified: 1,
        },
      });

      await tx.userSessions.create({
        data: {
          SessionSID: generateUniqueSID(SchemaCodes.UserSession),
          TokenHash: hashToken(sessionToken),
          UserID: user.UserID,
          ExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        },
      });
    });

    (await cookies()).set("session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    const roleCode = RoleCodeById[user.RoleID];
    return NextResponse.json({
      success: true,
      user: {
        UserID: user.UserID,
        UserSID: user.UserSID,
        Name: user.Name,
        Email: user.Email,
        Role: roleCode,
        CollegeID: user.CollegeID,
      },
      redirectTo: getDashboardPath(roleCode),
    });
  } catch (err) {
    console.error("Failed to verify login OTP:", err);
    return NextResponse.json(
      { success: false, message: "Unable to verify OTP right now. Please try again." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { emailSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { checkRateLimit, getClientIp } from "@/app/lib/rateLimit";
import {
  OTP_EXPIRY_MS,
  OTP_RESEND_COOLDOWN_MS,
  generateOtpCode,
  hashOtpCode,
} from "@/app/lib/otp";
import { sendLoginOtpEmail } from "@/app/lib/loginOtpMail";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`otp-send-ip:${ip}`, 20, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { success: false, message: "Too many OTP requests. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = emailSchema.safeParse(body?.email);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const email = parsed.data.trim().toLowerCase();

    const user = await prisma.users.findFirst({
      where: { Email: { equals: email, mode: "insensitive" } },
      include: {
        student: { select: { Status: true } },
      },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message:
            "No registered account found for this email. Only registered college users can sign in.",
        },
        { status: 404 }
      );
    }

    const isInactiveStudent =
      user.Role === "STUDENT" && user.student.some((s) => s.Status === false);

    if (
      user.IsActive === false ||
      user.AccountStatus === "SUSPENDED" ||
      isInactiveStudent
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Your account is inactive or suspended. Please contact your administrator.",
        },
        { status: 403 }
      );
    }

    const now = new Date();
    const recentOtp = await prisma.loginotp.findFirst({
      where: {
        UserID: user.UserID,
        ConsumedAt: null,
      },
      orderBy: { CreatedAt: "desc" },
    });

    if (recentOtp) {
      const elapsed = now.getTime() - new Date(recentOtp.LastSentAt).getTime();
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
        return NextResponse.json(
          {
            success: false,
            message: `Please wait ${waitSeconds}s before requesting a new OTP.`,
            retryAfterSeconds: waitSeconds,
          },
          { status: 429 }
        );
      }
    }

    const otp = generateOtpCode();
    const otpHash = hashOtpCode(user.Email, otp);
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

    await prisma.$transaction(async (tx) => {
      // Invalidate any previous unconsumed OTPs for this user
      await tx.loginotp.updateMany({
        where: { UserID: user.UserID, ConsumedAt: null },
        data: { ConsumedAt: now },
      });

      await tx.loginotp.create({
        data: {
          UserID: user.UserID,
          Email: user.Email.toLowerCase(),
          OtpHash: otpHash,
          ExpiresAt: expiresAt,
          Attempts: 0,
          LastSentAt: now,
        },
      });
    });

    await sendLoginOtpEmail(user.Email, user.Name, otp);

    return NextResponse.json({
      success: true,
      message: "A 6-digit verification code has been sent to your email.",
      cooldownSeconds: 60,
    });
  } catch (err) {
    console.error("Failed to send login OTP:", err);
    return NextResponse.json(
      { success: false, message: "Unable to send OTP right now. Please try again." },
      { status: 500 }
    );
  }
}

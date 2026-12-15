import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { sendResetEmail } from "@/app/lib/forgotpassmail";
import { ForgotPasswordSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { checkRateLimit, getClientIp } from "@/app/lib/rateLimit";
import { SchemaCodes, generateUniqueSID, hashToken } from "@/app/lib/schemaCodes";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests. Please try again later." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = ForgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodErrorMessage(parsed.error) },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  const user = await prisma.users.findFirst({
    where: {
      Email: { equals: normalizedEmail, mode: "insensitive" },
    },
  });

  if (!user) {
    return NextResponse.json({ message: "If email exists, link sent" });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.passwordResetTokens.create({
    data: {
      ResetTokenSID: generateUniqueSID(SchemaCodes.PasswordResetToken),
      UserID: user.UserID,
      TokenHash: hashToken(token),
      ExpiresAt: expiresAt,
    },
  });

  const resetLink = `${process.env.WEB_URL || new URL(req.url).origin}/reset-password?token=${token}`;

  try {
    await sendResetEmail(user.Email, resetLink);
  } catch (err) {
    console.error("Email service failed:", err);
  }

  return NextResponse.json({ message: "Reset link sent" });
}

import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { sendResetEmail } from "@/app/lib/forgotpassmail";
import { ForgotPasswordSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { checkRateLimit, getClientIp } from "@/app/lib/rateLimit";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests. Please try again later." },
      { status: 429 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = ForgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodErrorMessage(parsed.error) },
      { status: 400 },
    );
  }

  const { email } = parsed.data;

  const user = await prisma.users.findUnique({
    where: {
      Email:email,
    },
  });

  if (!user) {
    return NextResponse.json({ message: "If email exists, link sent" });
  }

  const token = crypto.randomBytes(32).toString("hex");

  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.passwordresettoken.create({
    data: {
      email,
      token,
      expiresAt,
    },
  });

  const resetLink = `${process.env.WEB_URL}/reset-password?token=${token}`;

  try {
    await sendResetEmail(email, resetLink);
  } catch (err) {
    console.error("Email service failed:", err);
  }

  return NextResponse.json({ message: "Reset link sent" });
}

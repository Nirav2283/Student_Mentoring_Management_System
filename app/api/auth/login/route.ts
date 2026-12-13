import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { cookies } from "next/headers";
import crypto from "crypto";
import { LoginSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { checkRateLimit, getClientIp } from "@/app/lib/rateLimit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { Email, Password } = parsed.data;

    const user = await prisma.users.findFirst({
      where: {
        Email,
      },
      include: {
        student: { select: { Status: true } },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid login" }, { status: 401 });
    }

    const isInactiveStudent =
      user.Role === "STUDENT" && user.student.some((s) => s.Status === false);

    if (user.IsActive === false || user.AccountStatus === "SUSPENDED" || isInactiveStudent) {
      return NextResponse.json(
        { error: "Your account is inactive or suspended. Please contact your administrator." },
        { status: 403 },
      );
    }

    if (user.AccountStatus === "INVITED") {
      return NextResponse.json(
        {
          error:
            "Your account is not activated yet. Please sign in with Google or Email OTP to activate your account.",
        },
        { status: 403 },
      );
    }

    const isMatch = await bcrypt.compare(Password, user.PasswordHash);

    if (!isMatch) {
      return NextResponse.json(
        { error: "Username or Password is incorrect" },
        { status: 401 },
      );
    }

    if (!user.EmailVerified) {
      return NextResponse.json(
        { error: "Please verify your email before login" },
        { status: 403 },
      );
    }

    const sessionToken = crypto.randomUUID();

    await prisma.usersession.create({
      data: {
        token: sessionToken,
        userId: user.UserID,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      },
    });
    (await cookies()).set("session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return NextResponse.json({
      success: true,
      user: {
        UserID: user.UserID,
        Name: user.Name,
        Email: user.Email,
        Role: user.Role,
        CollegeID: user.CollegeID,
      },
    });
  } catch (err: unknown) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 },
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: "API is working" });
}

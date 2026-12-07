import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcrypt";
import { sendAdminWelcomeEmail } from "@/app/lib/adminmail";
import crypto from "crypto";
import { SetupAdminSchema, formatZodErrorMessage } from "@/app/lib/validation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = SetupAdminSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodErrorMessage(parsed.error) },
        { status: 400 },
      );
    }

    const { Name, Email, Password, CollegeID } = parsed.data;

    const cookieStore = await cookies();
    const setupToken = cookieStore.get("setup_admin_token")?.value;
    if (!setupToken) {
      return NextResponse.json(
        { error: "Unauthorized: Missing college registration session" },
        { status: 403 },
      );
    }

    const PasswordHash = await bcrypt.hash(Password, 10);
    const verifyToken = crypto.randomBytes(32).toString("hex");

    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "CollegeID" FROM "college" WHERE "CollegeID" = ${CollegeID} FOR UPDATE`;

      const college = await tx.college.findUnique({
        where: { CollegeID },
      });
      if (!college) {
        return { error: "Invalid College", status: 404 as const };
      }

      const claimed = await tx.passwordresettoken.deleteMany({
        where: {
          email: `setup-admin:${CollegeID}`,
          token: setupToken,
          expiresAt: { gt: new Date() },
        },
      });

      if (claimed.count === 0) {
        return { error: "Invalid or expired registration session", status: 403 as const };
      }

      const existingAdmin = await tx.users.findFirst({
        where: {
          CollegeID,
          Role: "ADMIN",
        },
      });
      if (existingAdmin) {
        return { error: "Admin already exists", status: 409 as const };
      }

      const existingEmail = await tx.users.findUnique({
        where: { Email },
      });
      if (existingEmail) {
        return {
          error: "This email is already registered. Please use a different email.",
          status: 409 as const,
        };
      }

      const admin = await tx.users.create({
        data: {
          Name,
          Email,
          PasswordHash,
          Role: "ADMIN",
          CollegeID,
          EmailVerified: false,
          EmailVerifyToken: verifyToken,
          EmailVerifyExpiry: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        },
      });

      return { admin, college };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    cookieStore.delete("setup_admin_token");

    try {
      await sendAdminWelcomeEmail(Email, Name, txResult.college.CollegeName, verifyToken);
    } catch (mailError) {
      console.error("Email service failed:", mailError);
    }

    return NextResponse.json({
      success: true,
      message: "Admin created please verify email",
      adminId: txResult.admin.UserID,
    });
  } catch (err: unknown) {
    console.error("Setup admin error:", err);
    return NextResponse.json({ error: "Failed to create admin account" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    message: "API is working",
  });
}

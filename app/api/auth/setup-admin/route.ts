import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcrypt";
import { sendAdminWelcomeEmail } from "@/app/lib/adminmail";
import crypto from "crypto";
import { SetupAdminSchema, formatZodErrorMessage } from "@/app/lib/validation";
import {
  AccountStatusIds,
  RoleIds,
  SchemaCodes,
  generateUniqueSID,
  hashToken,
  verifySetupAdminToken,
} from "@/app/lib/schemaCodes";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = SetupAdminSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { Name, Email, Password, CollegeSID } = parsed.data;
    const normalizedEmail = Email.trim().toLowerCase();

    const cookieStore = await cookies();
    const setupToken = cookieStore.get("setup_admin_token")?.value;
    if (!setupToken || !verifySetupAdminToken(setupToken, CollegeSID)) {
      return NextResponse.json(
        { error: "Unauthorized: Missing or expired college registration session" },
        { status: 403 }
      );
    }

    const PasswordHash = await bcrypt.hash(Password, 10);
    const verifyToken = crypto.randomBytes(32).toString("hex");
    const verifyTokenHash = hashToken(verifyToken);

    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "CollegeID" FROM "Colleges" WHERE "CollegeSID" = ${CollegeSID} FOR UPDATE`;

      const college = await tx.colleges.findUnique({
        where: { CollegeSID },
      });
      if (!college) {
        return { error: "Invalid College", status: 404 as const };
      }

      const existingAdmin = await tx.users.findFirst({
        where: {
          CollegeID: college.CollegeID,
          RoleID: RoleIds.ADMIN,
        },
      });
      if (existingAdmin) {
        return { error: "Admin already exists", status: 409 as const };
      }

      const existingEmail = await tx.users.findUnique({
        where: { Email: normalizedEmail },
      });
      if (existingEmail) {
        return {
          error: "This email is already registered. Please use a different email.",
          status: 409 as const,
        };
      }

      const admin = await tx.users.create({
        data: {
          UserSID: generateUniqueSID(SchemaCodes.User),
          Name: Name.trim(),
          Email: normalizedEmail,
          RoleID: RoleIds.ADMIN,
          CollegeID: college.CollegeID,
          AccountStatusID: AccountStatusIds.ACTIVE,
          EmailVerified: 0,
          UserPassword: {
            create: {
              UserPasswordSID: generateUniqueSID(SchemaCodes.UserPassword),
              PasswordHash,
            },
          },
          EmailVerificationTokens: {
            create: {
              VerificationTokenSID: generateUniqueSID(SchemaCodes.EmailVerificationToken),
              TokenHash: verifyTokenHash,
              ExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
            },
          },
        },
      });

      return { admin, college };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    const { admin, college } = txResult;
    cookieStore.delete("setup_admin_token");

    try {
      const verifyUrl = `${process.env.WEB_URL || new URL(req.url).origin}/api/auth/verify-email?token=${verifyToken}`;
      await sendAdminWelcomeEmail(admin.Email, admin.Name, college.CollegeName, verifyUrl);
    } catch (mailError) {
      console.error("Failed to send verification email:", mailError);
    }

    return NextResponse.json({
      success: true,
      message: "Admin account created! Please verify your email before logging in.",
      admin: {
        UserSID: admin.UserSID,
        Name: admin.Name,
        Email: admin.Email,
        Role: "ADMIN",
        CollegeSID: college.CollegeSID,
      },
    });
  } catch (err) {
    console.error("Setup admin error:", err);
    return NextResponse.json(
      { error: "Failed to create admin account" },
      { status: 500 }
    );
  }
}

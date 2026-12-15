import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcrypt";
import { getSessionUser } from "@/app/lib/auth";
import { ChangePasswordSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { SchemaCodes, generateUniqueSID, hashToken } from "@/app/lib/schemaCodes";

export async function PUT(req: Request) {
  try {
    const sessionUser = await getSessionUser();

    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = ChangePasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { oldPassword, newPassword } = parsed.data;
    const user = await prisma.users.findUnique({
      where: { Email: sessionUser.Email },
      include: { UserPassword: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!user.UserPassword) {
      return NextResponse.json(
        { error: "No local password set. Use Forgot Password to set a password." },
        { status: 400 }
      );
    }

    const isMatch = await bcrypt.compare(oldPassword, user.UserPassword.PasswordHash);

    if (!isMatch) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const currentToken = (await cookies()).get("session")?.value;
    const currentTokenHash = currentToken ? hashToken(currentToken) : null;

    await prisma.$transaction(async (tx) => {
      await tx.userPasswords.upsert({
        where: { UserID: user.UserID },
        update: { PasswordHash: hashedPassword },
        create: {
          UserPasswordSID: generateUniqueSID(SchemaCodes.UserPassword),
          UserID: user.UserID,
          PasswordHash: hashedPassword,
        },
      });

      await tx.userSessions.updateMany({
        where: {
          UserID: user.UserID,
          RevokedAt: null,
          ...(currentTokenHash ? { TokenHash: { not: currentTokenHash } } : {}),
        },
        data: { RevokedAt: new Date() },
      });
    });

    return NextResponse.json({
      message: "Password updated successfully",
    });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

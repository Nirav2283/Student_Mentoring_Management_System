import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcrypt";
import { getSessionUser } from "@/app/lib/auth";
import { ChangePasswordSchema, formatZodErrorMessage } from "@/app/lib/validation";

export async function PUT(req: Request) {
  try {
    const sessionUser = await getSessionUser();

    if (!sessionUser) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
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
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    const isMatch = await bcrypt.compare(
      oldPassword,
      user.PasswordHash
    );

    if (!isMatch) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const currentToken = (await cookies()).get("session")?.value;

    await prisma.$transaction(async (tx) => {
      await tx.users.update({
        where: { UserID: user.UserID },
        data: { PasswordHash: hashedPassword },
      });

      await tx.usersession.deleteMany({
        where: {
          userId: user.UserID,
          ...(currentToken ? { token: { not: currentToken } } : {}),
        },
      });
    });

    return NextResponse.json({
      message: "Password updated successfully",
    });

  } catch (error) {
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

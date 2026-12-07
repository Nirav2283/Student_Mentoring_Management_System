import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { ResetPasswordSchema, formatZodErrorMessage } from "@/app/lib/validation";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = ResetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodErrorMessage(parsed.error) },
      { status: 400 },
    );
  }

  const { token, newPassword } = parsed.data;
  const hashed = await bcrypt.hash(newPassword, 10);

  const result = await prisma.$transaction(async (tx) => {
    const record = await tx.passwordresettoken.findUnique({
      where: { token },
    });

    if (
      !record ||
      record.expiresAt < new Date() ||
      record.email.startsWith("setup-admin:")
    ) {
      return { ok: false as const };
    }

    const deleted = await tx.passwordresettoken.deleteMany({
      where: {
        token,
        expiresAt: { gt: new Date() },
      },
    });

    if (deleted.count !== 1) {
      return { ok: false as const };
    }

    const updatedUser = await tx.users.update({
      where: { Email: record.email },
      data: { PasswordHash: hashed },
      select: { UserID: true },
    });

    await tx.usersession.deleteMany({
      where: { userId: updatedUser.UserID },
    });

    return { ok: true as const };
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: "Invalid or expired token" },
      { status: 400 },
    );
  }

  return NextResponse.json({ message: "Password reset successful" });
}

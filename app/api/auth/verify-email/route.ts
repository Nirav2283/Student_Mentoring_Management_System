import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import { hashToken } from "@/app/lib/schemaCodes";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Token missing" }, { status: 400 });
  }

  const tokenHash = hashToken(token);
  const now = new Date();

  const verified = await prisma.$transaction(async (tx) => {
    const record = await tx.emailVerificationTokens.findUnique({
      where: { TokenHash: tokenHash },
      select: {
        VerificationTokenID: true,
        UserID: true,
        ExpiresAt: true,
        ConsumedAt: true,
      },
    });

    if (!record || record.ConsumedAt || record.ExpiresAt <= now) {
      return false;
    }

    const claimed = await tx.emailVerificationTokens.updateMany({
      where: {
        VerificationTokenID: record.VerificationTokenID,
        ConsumedAt: null,
        ExpiresAt: { gt: now },
      },
      data: { ConsumedAt: now },
    });

    if (claimed.count !== 1) return false;

    await tx.users.update({
      where: { UserID: record.UserID },
      data: { EmailVerified: 1 },
    });

    return true;
  });

  if (!verified) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 400 });
  }

  return NextResponse.redirect(`${process.env.WEB_URL}/login`);
}

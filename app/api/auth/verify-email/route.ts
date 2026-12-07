import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Token missing" }, { status: 400 });
  }

  const updated = await prisma.users.updateMany({
    where: {
      EmailVerifyToken: token,
      EmailVerifyExpiry: { gt: new Date() },
    },
    data: {
      EmailVerified: true,
      EmailVerifyToken: null,
      EmailVerifyExpiry: null,
    },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 400 });
  }

  return NextResponse.redirect(`${process.env.WEB_URL}/login`);
}
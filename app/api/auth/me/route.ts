import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { RoleCodeById, hashToken } from "@/app/lib/schemaCodes";

export async function GET() {
  const token = (await cookies()).get("session")?.value;
  if (!token) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const session = await prisma.userSessions.findUnique({
    where: { TokenHash: hashToken(token) },
    include: {
      User: {
        include: {
          College: true,
        },
      },
    },
  });

  if (!session || session.RevokedAt || session.ExpiresAt < new Date()) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json({
    user: {
      sid: session.User.UserSID,
      name: session.User.Name,
      email: session.User.Email,
      role: RoleCodeById[session.User.RoleID],
      collegeSid: session.User.College?.CollegeSID ?? null,
      collegeName: session.User.College?.CollegeName ?? null,
    },
  });
}

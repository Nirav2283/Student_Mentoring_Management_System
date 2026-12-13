import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";

export const getSessionUser = cache(async () => {
  const token = (await cookies()).get("session")?.value;

  if (!token) return null;

  const session = await prisma.usersession.findFirst({
    where: {
      token,
      expiresAt: { gt: new Date() },
    },
    select: {
      users: {
        select: {
          UserID: true,
          CollegeID: true,
          Name: true,
          Email: true,
          Role: true,
          AccountStatus: true,
          IsActive: true,
          ProfileImagePath: true,
          student: {
            select: {
              Status: true,
            },
          },
          college: {
            select: {
              CollegeID: true,
              CollegeName: true,
            },
          },
        },
      },
    },
  });

  const isInactiveStudent =
    session?.users?.Role === "STUDENT" &&
    session.users.student.some((s) => s.Status === false);

  if (
    !session?.users ||
    session.users.IsActive === false ||
    session.users.AccountStatus === "SUSPENDED" ||
    isInactiveStudent
  ) {
    return null;
  }

  return session.users;
});

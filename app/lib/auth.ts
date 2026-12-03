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
          IsActive: true,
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

  if (!session?.users || session.users.IsActive === false) {
    return null;
  }

  return session.users;
});

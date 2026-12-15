import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import {
  AccountStatusCodeById,
  AccountStatusIds,
  ActivityStatusIds,
  RoleCodeById,
  RoleIds,
  hashToken,
} from "@/app/lib/schemaCodes";

export const getSessionUser = cache(async () => {
  const token = (await cookies()).get("session")?.value;

  if (!token) return null;

  const tokenHash = hashToken(token);

  const session = await prisma.userSessions.findFirst({
    where: {
      TokenHash: tokenHash,
      RevokedAt: null,
      ExpiresAt: { gt: new Date() },
    },
    select: {
      User: {
        select: {
          UserID: true,
          UserSID: true,
          CollegeID: true,
          Name: true,
          Email: true,
          MobileNo: true,
          RoleID: true,
          AccountStatusID: true,
          EmailVerified: true,
          ProfileImagePath: true,
          Student: {
            select: {
              ActivityStatusID: true,
            },
          },
          College: {
            select: {
              CollegeID: true,
              CollegeSID: true,
              CollegeName: true,
            },
          },
        },
      },
    },
  });

  const u = session?.User;
  if (!u) return null;

  const isInactiveStudent =
    u.RoleID === RoleIds.STUDENT &&
    u.Student?.ActivityStatusID === ActivityStatusIds.INACTIVE;

  if (u.AccountStatusID === AccountStatusIds.SUSPENDED || isInactiveStudent) {
    return null;
  }

  return {
    UserID: u.UserID,
    UserSID: u.UserSID,
    CollegeID: u.CollegeID,
    Name: u.Name,
    Email: u.Email,
    MobileNo: u.MobileNo,
    RoleID: u.RoleID,
    Role: RoleCodeById[u.RoleID],
    AccountStatusID: u.AccountStatusID,
    AccountStatus: AccountStatusCodeById[u.AccountStatusID],
    IsActive: u.AccountStatusID !== AccountStatusIds.SUSPENDED,
    EmailVerified: u.EmailVerified === 1,
    ProfileImagePath: u.ProfileImagePath,
    Student: u.Student,
    college: {
      CollegeID: u.College.CollegeID,
      CollegeSID: u.College.CollegeSID,
      CollegeName: u.College.CollegeName,
    },
  };
});

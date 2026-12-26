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

export interface SessionCollege {
  CollegeID: number;
  CollegeSID: string;
  CollegeName: string;
  ActivityStatusID: number;
  SubscriptionStatus: string;
  SubscriptionEndsAt: Date | null;
}

interface BaseSessionUser {
  UserID: number;
  UserSID: string;
  Name: string;
  Email: string;
  MobileNo: string | null;
  RoleID: number;
  AccountStatusID: number;
  AccountStatus: "INVITED" | "ACTIVE" | "SUSPENDED";
  IsActive: boolean;
  EmailVerified: boolean;
  ProfileImagePath: string | null;
  Student: { ActivityStatusID: number } | null;
}

export type SuperAdminSessionUser = BaseSessionUser & {
  Role: "SUPER_ADMIN";
  CollegeID: null;
  college: null;
};

export type CollegeSessionUser = BaseSessionUser & {
  Role: "ADMIN" | "MENTOR" | "STUDENT";
  CollegeID: number;
  college: SessionCollege;
};

export type SessionUser = SuperAdminSessionUser | CollegeSessionUser;

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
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
              ActivityStatusID: true,
              SubscriptionStatus: true,
              SubscriptionEndsAt: true,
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

  const base: BaseSessionUser = {
    UserID: u.UserID,
    UserSID: u.UserSID,
    Name: u.Name,
    Email: u.Email,
    MobileNo: u.MobileNo,
    RoleID: u.RoleID,
    AccountStatusID: u.AccountStatusID,
    AccountStatus: AccountStatusCodeById[u.AccountStatusID],
    IsActive: u.AccountStatusID !== AccountStatusIds.SUSPENDED,
    EmailVerified: u.EmailVerified === 1,
    ProfileImagePath: u.ProfileImagePath,
    Student: u.Student,
  };

  if (u.RoleID === RoleIds.SUPER_ADMIN) {
    return {
      ...base,
      Role: "SUPER_ADMIN",
      CollegeID: null,
      college: null,
    };
  }

  if (!u.College || u.CollegeID === null) {
    return null;
  }

  const role = RoleCodeById[u.RoleID];
  if (role === "SUPER_ADMIN") {
    return {
      ...base,
      Role: "SUPER_ADMIN",
      CollegeID: null,
      college: null,
    };
  }

  return {
    ...base,
    Role: role,
    CollegeID: u.CollegeID,
    college: {
      CollegeID: u.College.CollegeID,
      CollegeSID: u.College.CollegeSID,
      CollegeName: u.College.CollegeName,
      ActivityStatusID: u.College.ActivityStatusID,
      SubscriptionStatus: u.College.SubscriptionStatus,
      SubscriptionEndsAt: u.College.SubscriptionEndsAt,
    },
  };
});

export function isCollegeAccessBlocked(
  college?: {
    ActivityStatusID?: number | null;
    SubscriptionStatus?: string | null;
    SubscriptionEndsAt?: Date | string | null;
  } | null
): boolean {
  if (!college) return false;
  if (college.ActivityStatusID === ActivityStatusIds.INACTIVE) return true;
  const st = (college.SubscriptionStatus || "").toUpperCase();
  if (st === "SUSPENDED" || st === "CANCELLED" || st === "EXPIRED") return true;
  if (college.SubscriptionEndsAt) {
    const endsAt = new Date(college.SubscriptionEndsAt);
    if (!Number.isNaN(endsAt.getTime()) && endsAt <= new Date()) {
      return true;
    }
  }
  return false;
}

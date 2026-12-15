import { Prisma } from "@/app/generated/prisma/client";
import {
  AccountStatusIds,
  RoleIds,
  SchemaCodes,
  generateUniqueSID,
} from "@/app/lib/schemaCodes";

export interface CreateInvitedUserInput {
  Name: string;
  Email: string;
  MobileNo?: string | null;
  Role: "ADMIN" | "MENTOR" | "STUDENT";
  CollegeID: number;
}

/**
 * Common User Creation Service used by both Manual Addition and CSV Import.
 * Creates an account in INVITED status without a local password so the user
 * activates seamlessly on first login via Google OAuth or Email OTP.
 */
export async function createInvitedUser(
  tx: Prisma.TransactionClient,
  input: CreateInvitedUserInput
) {
  const normalizedEmail = input.Email.trim().toLowerCase();

  return tx.users.create({
    data: {
      UserSID: generateUniqueSID(SchemaCodes.User),
      Name: input.Name.trim(),
      Email: normalizedEmail,
      MobileNo: input.MobileNo ?? null,
      RoleID: RoleIds[input.Role],
      CollegeID: input.CollegeID,
      AccountStatusID: AccountStatusIds.INVITED,
      EmailVerified: 0,
    },
  });
}

export function getAppBaseUrl(req?: Request): string {
  const configured = process.env.WEB_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (req) {
    try {
      return new URL(req.url).origin;
    } catch {
      // fall through
    }
  }
  return "http://localhost:3000";
}

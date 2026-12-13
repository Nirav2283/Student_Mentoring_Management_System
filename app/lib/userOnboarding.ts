import crypto from "crypto";
import { Prisma, users_AccountStatus, users_Role } from "@/app/generated/prisma/client";

export interface CreateInvitedUserInput {
  Name: string;
  Email: string;
  Role: users_Role;
  CollegeID: number;
}

/**
 * Common User Creation Service used by both Manual Addition and CSV Import.
 * Creates an account in INVITED status with an unusable placeholder hash so
 * the user activates seamlessly on first login via Google OAuth or Email OTP.
 */
export async function createInvitedUser(
  tx: Prisma.TransactionClient,
  input: CreateInvitedUserInput
) {
  const normalizedEmail = input.Email.trim().toLowerCase();
  const unusableHash = `$INVITED$${crypto.randomBytes(24).toString("hex")}`;

  return tx.users.create({
    data: {
      Name: input.Name.trim(),
      Email: normalizedEmail,
      PasswordHash: unusableHash,
      Role: input.Role,
      CollegeID: input.CollegeID,
      AccountStatus: users_AccountStatus.INVITED,
      IsActive: true,
      EmailVerified: false,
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

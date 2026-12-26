import crypto from "crypto";

export const SchemaCodes = {
  College: "COL",
  Institute: "INS",
  Department: "DEP",
  User: "USR",
  Student: "STU",
  Mentor: "MNT",
  StudentMentor: "STM",
  MentoringSession: "SES",
  PreMentoringIntake: "PMI",
  UserPassword: "UPW",
  UserGoogleAccount: "UGA",
  EmailVerificationToken: "EVT",
  PasswordResetToken: "PRT",
  LoginOtp: "OTP",
  UserSession: "USS",
  DemoInquiry: "DMI",
  Plan: "PLN",
  BillingOrder: "ORD",
  ManualPayment: "PAY",
  OwnerActivationInvite: "INV",
  PlanVersion: "PLV",
  SubscriptionTerm: "TRM",
  SubscriptionAuditLog: "AUD",
  NotificationOutbox: "NTF",
} as const;

export const RoleIds = {
  ADMIN: 1,
  MENTOR: 2,
  STUDENT: 3,
  SUPER_ADMIN: 4,
} as const;

export const RoleCodeById: Record<number, "ADMIN" | "MENTOR" | "STUDENT" | "SUPER_ADMIN"> = {
  1: "ADMIN",
  2: "MENTOR",
  3: "STUDENT",
  4: "SUPER_ADMIN",
};

export const AccountStatusIds = {
  INVITED: 1,
  ACTIVE: 2,
  SUSPENDED: 3,
} as const;

export const AccountStatusCodeById: Record<number, "INVITED" | "ACTIVE" | "SUSPENDED"> = {
  1: "INVITED",
  2: "ACTIVE",
  3: "SUSPENDED",
};

export const ActivityStatusIds = {
  INACTIVE: 0,
  ACTIVE: 1,
} as const;

export const AttendanceStatusIds = {
  PRESENT: 1,
  ABSENT: 2,
} as const;

export const AttendanceStatusCodeById: Record<number, "PRESENT" | "ABSENT"> = {
  1: "PRESENT",
  2: "ABSENT",
};

export const StressLevelIds = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
} as const;

export const StressLevelCodeById: Record<number, "LOW" | "MEDIUM" | "HIGH"> = {
  1: "LOW",
  2: "MEDIUM",
  3: "HIGH",
};

export const LearnerTypeIds = {
  FAST: 1,
  AVERAGE: 2,
  ADVANCED: 3,
} as const;

export const LearnerTypeCodeById: Record<number, "FAST" | "AVERAGE" | "ADVANCED"> = {
  1: "FAST",
  2: "AVERAGE",
  3: "ADVANCED",
};

export function generateUniqueSID(prefix: string): string {
  return `${prefix}${crypto.randomUUID()}`.toUpperCase();
}

export function isValidSID(value: unknown, prefix?: string): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!/^[A-Z0-9-]{8,64}$/.test(trimmed)) return false;
  if (prefix && !trimmed.startsWith(prefix)) return false;
  return true;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function getSetupSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    process.env.DATABASE_URL ||
    "mentora-setup-secret"
  );
}

export function signSetupAdminToken(collegeSid: string, ttlMs = 60 * 60 * 1000): string {
  const payload = Buffer.from(
    JSON.stringify({ collegeSid, exp: Date.now() + ttlMs }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSetupSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySetupAdminToken(token: string, expectedCollegeSid: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSetupSecret())
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      collegeSid?: string;
      exp?: number;
    };
    return (
      data.collegeSid === expectedCollegeSid &&
      typeof data.exp === "number" &&
      data.exp > Date.now()
    );
  } catch {
    return false;
  }
}

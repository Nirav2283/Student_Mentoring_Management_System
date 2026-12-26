import nodemailer from "nodemailer";
import { prisma } from "@/app/lib/prisma";
import { mapPlanRowToDTO, type SubscriptionPlanDTO } from "@/app/lib/planSchema";
import {
  escapeEmailHtml,
  getMentoraLogoAttachment,
  mentoraEmailTemplate,
} from "@/app/lib/emailTemplate";
import { getFinancialYearCode, type PlanSnapshotData } from "@/app/lib/billingSchema";
import {
  ActivityStatusIds,
  SchemaCodes,
  generateUniqueSID,
} from "@/app/lib/schemaCodes";

export interface MentoraSellerDetails {
  legalName: string;
  address: string;
  billingEmail: string;
  phone: string;
  gstin: string | null;
  pan: string | null;
  website: string;
  sacCode: string;
  bankAccountHolder: string | null;
  bankName: string | null;
  bankBranch: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  upiId: string | null;
  chequePayableName: string | null;
}

export function getMentoraSellerDetails(): MentoraSellerDetails {
  return {
    legalName: process.env.MENTORA_LEGAL_NAME || "Mentora",
    address: process.env.MENTORA_ADDRESS || "Rajkot, Gujarat, India",
    billingEmail:
      process.env.MENTORA_BILLING_EMAIL || process.env.EMAIL_USER || "billing@mentora.app",
    phone: process.env.MENTORA_PHONE || "",
    gstin: process.env.MENTORA_GSTIN || null,
    pan: process.env.MENTORA_PAN || null,
    website: process.env.WEB_URL || "https://mentora.app",
    sacCode: process.env.MENTORA_SAC_CODE || "998314",
    bankAccountHolder: process.env.MENTORA_BANK_HOLDER || null,
    bankName: process.env.MENTORA_BANK_NAME || null,
    bankBranch: process.env.MENTORA_BANK_BRANCH || null,
    bankAccountNumber: process.env.MENTORA_BANK_ACCOUNT || null,
    bankIfsc: process.env.MENTORA_BANK_IFSC || null,
    upiId: process.env.MENTORA_UPI_ID || null,
    chequePayableName: process.env.MENTORA_CHEQUE_PAYABLE || null,
  };
}

/**
 * Generates a consecutive financial-year invoice number (e.g. MT/26-27/0001),
 * unique within the Indian FY (Apr-Mar) and strictly <= 16 characters.
 */
export async function generateNextInvoiceNumber(): Promise<string> {
  const fy = getFinancialYearCode();
  const prefix = `MT/${fy}/`;
  const existing = await prisma.billingOrders.findMany({
    where: { InvoiceNumber: { startsWith: prefix } },
    select: { InvoiceNumber: true },
  });
  let maxSeq = 0;
  for (const row of existing) {
    const suffix = row.InvoiceNumber.slice(prefix.length);
    const num = Number.parseInt(suffix, 10);
    if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

type TxLike = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * Applies a paid BillingOrder directly to an EXISTING college without
 * creating a new admin account or requiring the onboarding form again.
 */
export async function applyPaidOrderToExistingCollege({
  tx,
  order,
  actorUserId,
  now = new Date(),
}: {
  tx: TxLike;
  order: {
    OrderID: number;
    CollegeID: number;
    InvoiceNumber: string;
    PlanSnapshot: unknown;
    TermStartsAt: Date | null;
    TermEndsAt: Date | null;
    AppliedAt: Date | null;
  };
  actorUserId: number;
  now?: Date;
}) {
  if (order.AppliedAt) return false;

  const snap = order.PlanSnapshot as unknown as PlanSnapshotData;
  const termStartsAt = order.TermStartsAt || now;
  const termEndsAt =
    order.TermEndsAt || new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  await tx.subscriptionTerms.updateMany({
    where: { CollegeID: order.CollegeID, Status: "ACTIVE" },
    data: { Status: "SUPERSEDED", ClosedAt: now, UpdatedAt: now },
  });

  // Avoid unique constraint collision if SourceOrderID already exists
  const existingTermForOrder = await tx.subscriptionTerms.findUnique({
    where: { SourceOrderID: order.OrderID },
    select: { TermID: true },
  });

  if (existingTermForOrder) {
    await tx.subscriptionTerms.update({
      where: { TermID: existingTermForOrder.TermID },
      data: {
        PlanCode: snap?.planSid || "STANDARD",
        Snapshot: order.PlanSnapshot as object,
        Status: "ACTIVE",
        StartsAt: termStartsAt,
        EndsAt: termEndsAt,
        ActivatedAt: now,
        ClosedAt: null,
        UpdatedAt: now,
      },
    });
  } else {
    await tx.subscriptionTerms.create({
      data: {
        TermSID: generateUniqueSID(SchemaCodes.SubscriptionTerm),
        CollegeID: order.CollegeID,
        PlanCode: snap?.planSid || "STANDARD",
        Snapshot: order.PlanSnapshot as object,
        Status: "ACTIVE",
        StartsAt: termStartsAt,
        EndsAt: termEndsAt,
        SourceOrderID: order.OrderID,
        ActivatedAt: now,
        UpdatedAt: now,
      },
    });
  }

  await tx.colleges.update({
    where: { CollegeID: order.CollegeID },
    data: {
      ActivityStatusID: ActivityStatusIds.ACTIVE,
      SubscriptionStatus: "ACTIVE",
      LifecycleStatus: "ACTIVE",
      SubscriptionEndsAt: termEndsAt,
      CleanupEligibleAt: null,
    },
  });

  await tx.billingOrders.update({
    where: { OrderID: order.OrderID },
    data: { AppliedAt: now, UpdatedAt: now },
  });

  await tx.subscriptionAuditLogs.create({
    data: {
      AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
      ActorUserID: actorUserId,
      ActorRole: "SUPER_ADMIN",
      CollegeID: order.CollegeID,
      OrderID: order.OrderID,
      Action: "EXISTING_COLLEGE_PLAN_APPLIED",
      Reason: `Applied ${snap?.planName || "Paid"} plan (${order.InvoiceNumber}) to existing college without re-onboarding`,
    },
  });

  return true;
}

/**
 * Automatically syncs expired SubscriptionTerms and Colleges in the DB
 * so SubscriptionStatus and LifecycleStatus never stay stale (e.g. ENTERPRISE / PAID_ACTIVE)
 * after the plan end date has passed.
 */
export async function syncExpiredSubscriptions(collegeId?: number) {
  const now = new Date();
  const termWhere = collegeId
    ? { CollegeID: collegeId, Status: "ACTIVE", EndsAt: { lte: now } }
    : { Status: "ACTIVE", EndsAt: { lte: now } };

  await prisma.subscriptionTerms.updateMany({
    where: termWhere,
    data: {
      Status: "EXPIRED",
      ClosedAt: now,
      UpdatedAt: now,
    },
  });

  const collegeWhere = collegeId
    ? {
        CollegeID: collegeId,
        SubscriptionEndsAt: { lte: now },
        OR: [
          { SubscriptionStatus: { notIn: ["EXPIRED", "CANCELLED", "SUSPENDED"] } },
          { LifecycleStatus: { notIn: ["EXPIRED", "CANCELLED", "SUSPENDED"] } },
          { ActivityStatusID: ActivityStatusIds.ACTIVE },
        ],
      }
    : {
        SubscriptionEndsAt: { lte: now },
        OR: [
          { SubscriptionStatus: { notIn: ["EXPIRED", "CANCELLED", "SUSPENDED"] } },
          { LifecycleStatus: { notIn: ["EXPIRED", "CANCELLED", "SUSPENDED"] } },
          { ActivityStatusID: ActivityStatusIds.ACTIVE },
        ],
      };

  await prisma.colleges.updateMany({
    where: collegeWhere,
    data: {
      SubscriptionStatus: "EXPIRED",
      LifecycleStatus: "EXPIRED",
      ActivityStatusID: ActivityStatusIds.INACTIVE,
    },
  });
}

export async function getPlanDtoBySid(
  planSid: string
): Promise<SubscriptionPlanDTO | null> {
  const row = await prisma.subscriptionPlans.findUnique({
    where: { PlanSID: planSid },
  });
  return row ? mapPlanRowToDTO(row) : null;
}

export async function sendActivationInviteMail({
  to,
  subject,
  bodyHtml,
  activationUrl,
  collegeName,
}: {
  to: string;
  subject: string;
  bodyHtml: string;
  activationUrl: string;
  collegeName: string;
}) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const safeCollege = escapeEmailHtml(collegeName);

  const html = mentoraEmailTemplate({
    preheader: `Activate your Mentora account for ${safeCollege}`,
    footerNote:
      "This activation link was issued by Mentora Super Admin after subscription verification.",
    body: `
      <div style="font-size:15px; color:#374151; line-height:1.65;">
        ${bodyHtml}
      </div>
      <div style="margin-top:24px; padding-top:16px; border-top:1px solid #e5e7eb;">
        <p style="margin:0 0 8px; font-size:13px; color:#4b5563;">
          Direct Activation Link:
        </p>
        <p style="margin:0; font-size:12px; color:#6b7280; word-break:break-all;">
          <a href="${activationUrl}" style="color:#1a1a1a; text-decoration:underline;">${activationUrl}</a>
        </p>
      </div>
    `,
  });

  await transporter.sendMail({
    from: `"Mentora" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
    attachments: getMentoraLogoAttachment(),
  });
}

export async function sendGenericSuperAdminMail({
  to,
  subject,
  bodyHtml,
  preheader,
}: {
  to: string;
  subject: string;
  bodyHtml: string;
  preheader?: string;
}) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const html = mentoraEmailTemplate({
    preheader: preheader || subject,
    footerNote: "Sent by Mentora Super Admin.",
    body: `
      <div style="font-size:15px; color:#374151; line-height:1.65;">
        ${bodyHtml}
      </div>
    `,
  });

  await transporter.sendMail({
    from: `"Mentora" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
    attachments: getMentoraLogoAttachment(),
  });
}

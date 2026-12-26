import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import {
  ActivityStatusIds,
  generateUniqueSID,
  hashToken,
  SchemaCodes,
} from "@/app/lib/schemaCodes";
import { type PlanSnapshotData } from "@/app/lib/billingSchema";
import {
  sendActivationInviteMail,
  sendGenericSuperAdminMail,
} from "@/app/lib/billingServer";
import { escapeEmailHtml } from "@/app/lib/emailTemplate";

export const dynamic = "force-dynamic";

const sendEmailSchema = z.object({
  audience: z.enum([
    "ACTIVATION_ORDER",
    "COLLEGES",
    "DEMO_INQUIRIES",
    "CUSTOM",
  ]),
  eventType: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .default("CUSTOM_ANNOUNCEMENT"),
  orderSid: z.string().trim().optional().nullable(),
  recipientEmail: z.string().trim().optional().nullable(),
  collegeIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  inquirySids: z.array(z.string().trim().min(1)).optional().default([]),
  customEmails: z.string().trim().optional().nullable(),
  subject: z.string().trim().min(3, "Subject is required").max(200),
  bodyHtml: z.string().trim().min(5, "Email body is required").max(30000),
});

function replaceTemplateVars({
  input,
  isHtml,
  collegeName,
  adminName,
  email,
  planName,
  billingCycle,
  amountStr,
  invoiceNumber,
  activationUrl,
  supportEmail,
  website,
}: {
  input: string;
  isHtml: boolean;
  collegeName: string;
  adminName: string;
  email: string;
  planName: string;
  billingCycle: string;
  amountStr: string;
  invoiceNumber: string;
  activationUrl?: string;
  supportEmail: string;
  website: string;
}) {
  const val = (v: string) => (isHtml ? escapeEmailHtml(v) : v);
  const linkMarkup = activationUrl
    ? isHtml
      ? `<a href="${activationUrl}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Activate Mentora Account</a>`
      : activationUrl
    : "";

  return input
    .replace(/\{\s*College name\s*\}/gi, val(collegeName))
    .replace(/\{\s*Admin name\s*\}/gi, val(adminName))
    .replace(/\{\s*College email\s*\}/gi, val(email))
    .replace(/\{\s*Plan name\s*\}/gi, val(planName))
    .replace(/\{\s*Billing cycle\s*\}/gi, val(billingCycle))
    .replace(/\{\s*Amount\s*\}/gi, val(amountStr))
    .replace(/\{\s*Invoice number\s*\}/gi, val(invoiceNumber))
    .replace(/\{\s*Activation link\s*\}/gi, linkMarkup)
    .replace(/\{\s*System name\s*\}/gi, "Mentora")
    .replace(/\{\s*Support email\s*\}/gi, val(supportEmail))
    .replace(/\{\s*Website\s*\}/gi, val(website));
}

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [paidOrders, colleges, inquiries] = await Promise.all([
      prisma.billingOrders.findMany({
        where: { Status: "PAID" },
        orderBy: { CreatedAt: "desc" },
        include: {
          Colleges: {
            select: {
              CollegeSID: true,
              CollegeName: true,
              Email: true,
            },
          },
        },
      }),
      prisma.colleges.findMany({
        where: { ActivityStatusID: ActivityStatusIds.ACTIVE },
        orderBy: { CollegeName: "asc" },
        select: {
          CollegeID: true,
          CollegeSID: true,
          CollegeName: true,
          Email: true,
          SubscriptionStatus: true,
        },
      }),
      prisma.demoInquiries.findMany({
        orderBy: { CreatedAt: "desc" },
        take: 200,
        select: {
          DemoInquirySID: true,
          Name: true,
          Institution: true,
          Email: true,
          RequestedPlan: true,
          Status: true,
        },
      }),
    ]);

    return NextResponse.json({
      paidOrders,
      colleges,
      inquiries,
    });
  } catch (error) {
    console.error("Failed to fetch email center data:", error);
    return NextResponse.json(
      { error: "Failed to load email center data" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = sendEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const origin =
      process.env.WEB_URL?.replace(/\/+$/, "") ||
      request.nextUrl.origin.replace(/\/+$/, "");
    const supportEmail = process.env.EMAIL_USER || "support@mentora.app";

    // Case 1: Paid Order Activation Email (creates OwnerActivationInvites token)
    if (data.audience === "ACTIVATION_ORDER") {
      if (!data.orderSid) {
        return NextResponse.json(
          { error: "Please select a paid order" },
          { status: 400 }
        );
      }
      const order = await prisma.billingOrders.findUnique({
        where: { OrderSID: data.orderSid },
        include: { Colleges: true },
      });
      if (!order) {
        return NextResponse.json(
          { error: "Paid order not found" },
          { status: 404 }
        );
      }

      const recipientEmail = (
        data.recipientEmail ||
        order.Colleges?.Email ||
        order.BuyerEmailNormalized
      )
        .trim()
        .toLowerCase();

      if (!z.string().email().safeParse(recipientEmail).success) {
        return NextResponse.json(
          { error: "Please enter a valid recipient email" },
          { status: 400 }
        );
      }

      const isExistingCollege = Boolean(order.CollegeID);
      const snap = order.PlanSnapshot as unknown as PlanSnapshotData;
      const collegeName = order.Colleges?.CollegeName || order.BuyerInstitution;
      const amountStr = `₹${Math.round(order.AmountDueMinor / 100).toLocaleString("en-IN")}`;

      // Existing college: send direct Sign-In confirmation (NO new onboarding token/form!)
      if (isExistingCollege) {
        const loginUrl = `${origin}/login`;
        const finalSubject = replaceTemplateVars({
          input: data.subject,
          isHtml: false,
          collegeName,
          adminName: order.BuyerName,
          email: recipientEmail,
          planName: snap?.planName || "Standard",
          billingCycle: snap?.billingCycle || "Yearly",
          amountStr,
          invoiceNumber: order.InvoiceNumber,
          activationUrl: loginUrl,
          supportEmail,
          website: origin,
        });

        const finalBodyHtml = replaceTemplateVars({
          input: data.bodyHtml,
          isHtml: true,
          collegeName,
          adminName: order.BuyerName,
          email: recipientEmail,
          planName: snap?.planName || "Standard",
          billingCycle: snap?.billingCycle || "Yearly",
          amountStr,
          invoiceNumber: order.InvoiceNumber,
          activationUrl: loginUrl,
          supportEmail,
          website: origin,
        }).replace(
          /Activate Mentora Account/g,
          "Sign In to Mentora"
        );

        await sendGenericSuperAdminMail({
          to: recipientEmail,
          subject: finalSubject,
          bodyHtml: finalBodyHtml,
        });

        await prisma.notificationOutbox.create({
          data: {
            OutboxSID: generateUniqueSID(SchemaCodes.NotificationOutbox),
            DedupeKey: generateUniqueSID("DED"),
            CollegeID: order.CollegeID,
            EventType: "COLLEGE_PLAN_UPDATED",
            RecipientEmail: recipientEmail,
            Payload: {
              audience: "ACTIVATION_ORDER",
              invoiceNumber: order.InvoiceNumber,
              collegeName,
              subject: finalSubject,
            },
            Status: "SENT",
            SentAt: new Date(),
            UpdatedAt: new Date(),
          },
        });

        return NextResponse.json({
          success: true,
          sentCount: 1,
          failedCount: 0,
          recipientEmail,
          isExistingCollege: true,
        });
      }

      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const activationUrl = `${origin}/activate?token=${rawToken}`;

      const finalSubject = replaceTemplateVars({
        input: data.subject,
        isHtml: false,
        collegeName,
        adminName: order.BuyerName,
        email: recipientEmail,
        planName: snap?.planName || "Standard",
        billingCycle: snap?.billingCycle || "Yearly",
        amountStr,
        invoiceNumber: order.InvoiceNumber,
        activationUrl,
        supportEmail,
        website: origin,
      });

      const finalBodyHtml = replaceTemplateVars({
        input: data.bodyHtml,
        isHtml: true,
        collegeName,
        adminName: order.BuyerName,
        email: recipientEmail,
        planName: snap?.planName || "Standard",
        billingCycle: snap?.billingCycle || "Yearly",
        amountStr,
        invoiceNumber: order.InvoiceNumber,
        activationUrl,
        supportEmail,
        website: origin,
      });

      await prisma.$transaction(async (tx) => {
        await tx.ownerActivationInvites.updateMany({
          where: { OrderID: order.OrderID, ConsumedAt: null, RevokedAt: null },
          data: { RevokedAt: new Date() },
        });
        await tx.ownerActivationInvites.create({
          data: {
            InviteSID: generateUniqueSID(SchemaCodes.OwnerActivationInvite),
            OrderID: order.OrderID,
            RecipientEmailNormalized: recipientEmail,
            TokenHash: tokenHash,
            Purpose: order.CollegeID
              ? "EXISTING_PAID_ACTIVATION"
              : "NEW_PAID_ACTIVATION",
            ExpiresAt: expiresAt,
            CreatedByUserID: sessionUser.UserID,
          },
        });
        await tx.notificationOutbox.create({
          data: {
            OutboxSID: generateUniqueSID(SchemaCodes.NotificationOutbox),
            DedupeKey: generateUniqueSID("DED"),
            CollegeID: order.CollegeID,
            EventType: "OWNER_ACTIVATION_INVITE",
            RecipientEmail: recipientEmail,
            Payload: {
              audience: "ACTIVATION_ORDER",
              invoiceNumber: order.InvoiceNumber,
              collegeName,
              subject: finalSubject,
            },
            Status: "SENT",
            SentAt: new Date(),
            UpdatedAt: new Date(),
          },
        });
        await tx.subscriptionAuditLogs.create({
          data: {
            AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
            ActorUserID: sessionUser.UserID,
            ActorRole: "SUPER_ADMIN",
            CollegeID: order.CollegeID,
            OrderID: order.OrderID,
            Action: "ACTIVATION_EMAIL_SENT",
            Reason: `Activation email sent to ${recipientEmail}`,
          },
        });
      });

      await sendActivationInviteMail({
        to: recipientEmail,
        subject: finalSubject,
        bodyHtml: finalBodyHtml,
        activationUrl,
        collegeName,
      });

      return NextResponse.json({
        success: true,
        sentCount: 1,
        failedCount: 0,
        activationUrl,
        recipientEmail,
      });
    }

    // Build generic recipient list for COLLEGES, DEMO_INQUIRIES, or CUSTOM
    type RecipientTarget = {
      email: string;
      collegeId: number | null;
      collegeName: string;
      adminName: string;
      planName: string;
      billingCycle: string;
      amountStr: string;
      invoiceNumber: string;
      activationUrl?: string;
      eventType: string;
    };

    const targets: RecipientTarget[] = [];

    if (data.audience === "COLLEGES") {
      if (!data.collegeIds.length) {
        return NextResponse.json(
          { error: "Please select at least one running college" },
          { status: 400 }
        );
      }
      const selected = await prisma.colleges.findMany({
        where: { CollegeID: { in: data.collegeIds } },
        select: {
          CollegeID: true,
          CollegeName: true,
          Email: true,
          SubscriptionTerms: {
            orderBy: { CreatedAt: "desc" },
            take: 1,
            select: { Snapshot: true },
          },
          BillingOrders: {
            orderBy: { CreatedAt: "desc" },
            take: 1,
            select: {
              InvoiceNumber: true,
              AmountDueMinor: true,
              BuyerName: true,
              PlanSnapshot: true,
            },
          },
        },
      });
      for (const col of selected) {
        if (col.Email && z.string().email().safeParse(col.Email).success) {
          const latestTermSnap = col.SubscriptionTerms[0]?.Snapshot as unknown as
            | PlanSnapshotData
            | undefined;
          const latestOrder = col.BillingOrders[0];
          const latestOrderSnap = latestOrder?.PlanSnapshot as unknown as
            | PlanSnapshotData
            | undefined;
          const resolvedSnap = latestTermSnap || latestOrderSnap;

          const realPlanName = resolvedSnap?.planName || "";
          const realCycle = resolvedSnap?.billingCycle || "";
          const realAmount =
            latestOrder?.AmountDueMinor !== undefined
              ? `₹${Math.round(latestOrder.AmountDueMinor / 100).toLocaleString("en-IN")}`
              : resolvedSnap?.negotiatedPriceInr !== undefined
                ? `₹${Math.round(resolvedSnap.negotiatedPriceInr).toLocaleString("en-IN")}`
                : "";

          targets.push({
            email: col.Email.toLowerCase(),
            collegeId: col.CollegeID,
            collegeName: col.CollegeName,
            adminName: latestOrder?.BuyerName || `${col.CollegeName} Admin`,
            planName: realPlanName,
            billingCycle: realCycle,
            amountStr: realAmount,
            invoiceNumber: latestOrder?.InvoiceNumber || "",
            activationUrl: `${origin}/login`,
            eventType: data.eventType || "COLLEGE_ANNOUNCEMENT",
          });
        }
      }
    } else if (data.audience === "DEMO_INQUIRIES") {
      if (!data.inquirySids.length) {
        return NextResponse.json(
          { error: "Please select at least one demo inquiry" },
          { status: 400 }
        );
      }
      const selected = await prisma.demoInquiries.findMany({
        where: { DemoInquirySID: { in: data.inquirySids } },
        select: {
          Name: true,
          Institution: true,
          Email: true,
          RequestedPlan: true,
          CollegeID: true,
        },
      });
      for (const inq of selected) {
        if (inq.Email && z.string().email().safeParse(inq.Email).success) {
          targets.push({
            email: inq.Email.toLowerCase(),
            collegeId: inq.CollegeID ?? null,
            collegeName: inq.Institution,
            adminName: inq.Name,
            planName: inq.RequestedPlan || "Mentora",
            billingCycle: "",
            amountStr: "",
            invoiceNumber: "",
            eventType: data.eventType || "DEMO_FOLLOWUP",
          });
        }
      }
    } else if (data.audience === "CUSTOM") {
      const rawList = (data.customEmails || "")
        .split(/[,;\n]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const uniqueEmails = Array.from(new Set(rawList));
      const invalid = uniqueEmails.filter(
        (e) => !z.string().email().safeParse(e).success
      );
      if (uniqueEmails.length === 0 || invalid.length > 0) {
        return NextResponse.json(
          {
            error:
              invalid.length > 0
                ? `Invalid email address: ${invalid[0]}`
                : "Please enter at least one valid email address",
          },
          { status: 400 }
        );
      }
      for (const em of uniqueEmails) {
        targets.push({
          email: em,
          collegeId: null,
          collegeName: "Institution",
          adminName: "Team",
          planName: "Mentora",
          billingCycle: "",
          amountStr: "",
          invoiceNumber: "",
          eventType: data.eventType || "CUSTOM_EMAIL",
        });
      }
    }

    if (targets.length === 0) {
      return NextResponse.json(
        { error: "No valid recipient email addresses found for selection" },
        { status: 400 }
      );
    }

    let sentCount = 0;
    const failed: Array<{ email: string; error: string }> = [];

    for (const target of targets) {
      const finalSubject = replaceTemplateVars({
        input: data.subject,
        isHtml: false,
        collegeName: target.collegeName,
        adminName: target.adminName,
        email: target.email,
        planName: target.planName,
        billingCycle: target.billingCycle,
        amountStr: target.amountStr,
        invoiceNumber: target.invoiceNumber,
        activationUrl: target.activationUrl,
        supportEmail,
        website: origin,
      });

      const finalBodyHtml = replaceTemplateVars({
        input: data.bodyHtml,
        isHtml: true,
        collegeName: target.collegeName,
        adminName: target.adminName,
        email: target.email,
        planName: target.planName,
        billingCycle: target.billingCycle,
        amountStr: target.amountStr,
        invoiceNumber: target.invoiceNumber,
        activationUrl: target.activationUrl,
        supportEmail,
        website: origin,
      }).replace(/Activate Mentora Account/g, "Sign In to Mentora");

      try {
        await sendGenericSuperAdminMail({
          to: target.email,
          subject: finalSubject,
          bodyHtml: finalBodyHtml,
        });

        await prisma.notificationOutbox.create({
          data: {
            OutboxSID: generateUniqueSID(SchemaCodes.NotificationOutbox),
            DedupeKey: generateUniqueSID("DED"),
            CollegeID: target.collegeId,
            EventType: target.eventType,
            RecipientEmail: target.email,
            Payload: {
              audience: data.audience,
              collegeName: target.collegeName,
              subject: finalSubject,
            },
            Status: "SENT",
            SentAt: new Date(),
            UpdatedAt: new Date(),
          },
        });
        sentCount += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Send failed";
        failed.push({ email: target.email, error: message });
        await prisma.notificationOutbox.create({
          data: {
            OutboxSID: generateUniqueSID(SchemaCodes.NotificationOutbox),
            DedupeKey: generateUniqueSID("DED"),
            CollegeID: target.collegeId,
            EventType: target.eventType,
            RecipientEmail: target.email,
            Payload: {
              audience: data.audience,
              collegeName: target.collegeName,
              subject: finalSubject,
            },
            Status: "FAILED",
            LastError: message,
            UpdatedAt: new Date(),
          },
        });
      }
    }

    return NextResponse.json({
      success: sentCount > 0,
      sentCount,
      failedCount: failed.length,
      failed,
    });
  } catch (error) {
    console.error("Failed to send emails:", error);
    return NextResponse.json(
      { error: "Failed to send email. Check email credentials or try again." },
      { status: 500 }
    );
  }
}

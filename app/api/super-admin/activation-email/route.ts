import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import {
  generateUniqueSID,
  hashToken,
  SchemaCodes,
} from "@/app/lib/schemaCodes";
import {
  sendActivationEmailSchema,
  type PlanSnapshotData,
} from "@/app/lib/billingSchema";
import { sendActivationInviteMail } from "@/app/lib/billingServer";
import { escapeEmailHtml } from "@/app/lib/emailTemplate";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [orders, invites] = await Promise.all([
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
          OwnerActivationInvites: {
            orderBy: { CreatedAt: "desc" },
            take: 1,
          },
        },
      }),
      prisma.ownerActivationInvites.findMany({
        orderBy: { CreatedAt: "desc" },
        take: 50,
        include: {
          BillingOrders: {
            select: {
              OrderSID: true,
              InvoiceNumber: true,
              BuyerInstitution: true,
              BuyerName: true,
              PlanSnapshot: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({ orders, invites });
  } catch (error) {
    console.error("Failed to fetch activation email data:", error);
    return NextResponse.json(
      { error: "Failed to load activation email data" },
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
    const parsed = sendActivationEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const order = await prisma.billingOrders.findUnique({
      where: { OrderSID: data.orderSid },
      include: { Colleges: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Paid order not found" }, { status: 404 });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const origin =
      process.env.WEB_URL?.replace(/\/+$/, "") ||
      request.nextUrl.origin.replace(/\/+$/, "");
    const activationUrl = `${origin}/activate?token=${rawToken}`;

    const snap = order.PlanSnapshot as unknown as PlanSnapshotData;
    const collegeName = order.Colleges?.CollegeName || order.BuyerInstitution;
    const adminName = order.BuyerName;
    const recipientEmail = data.recipientEmail.toLowerCase();
    const amountStr = `₹${Math.round(order.AmountDueMinor / 100).toLocaleString("en-IN")}`;
    const supportEmail = process.env.EMAIL_USER || "support@mentora.app";

    const replaceVars = (input: string, isHtml: boolean) => {
      const val = (v: string) => (isHtml ? escapeEmailHtml(v) : v);
      const linkMarkup = isHtml
        ? `<a href="${activationUrl}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Activate Mentora Account</a>`
        : activationUrl;

      return input
        .replace(/\{\s*College name\s*\}/gi, val(collegeName))
        .replace(/\{\s*Admin name\s*\}/gi, val(adminName))
        .replace(/\{\s*College email\s*\}/gi, val(recipientEmail))
        .replace(/\{\s*Plan name\s*\}/gi, val(snap?.planName || "Standard"))
        .replace(/\{\s*Billing cycle\s*\}/gi, val(snap?.billingCycle || "Yearly"))
        .replace(/\{\s*Amount\s*\}/gi, val(amountStr))
        .replace(/\{\s*Invoice number\s*\}/gi, val(order.InvoiceNumber))
        .replace(/\{\s*Activation link\s*\}/gi, linkMarkup)
        .replace(/\{\s*System name\s*\}/gi, "Mentora")
        .replace(/\{\s*Support email\s*\}/gi, val(supportEmail))
        .replace(/\{\s*Website\s*\}/gi, val(origin));
    };

    const finalSubject = replaceVars(data.subject, false);
    const finalBodyHtml = replaceVars(data.bodyHtml, true);

    await prisma.$transaction(async (tx) => {
      await tx.ownerActivationInvites.updateMany({
        where: {
          OrderID: order.OrderID,
          ConsumedAt: null,
          RevokedAt: null,
        },
        data: { RevokedAt: new Date() },
      });

      await tx.ownerActivationInvites.create({
        data: {
          InviteSID: generateUniqueSID(SchemaCodes.OwnerActivationInvite),
          OrderID: order.OrderID,
          RecipientEmailNormalized: recipientEmail,
          TokenHash: tokenHash,
          Purpose: order.CollegeID ? "EXISTING_PAID_ACTIVATION" : "NEW_PAID_ACTIVATION",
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
            invoiceNumber: order.InvoiceNumber,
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
      activationUrl,
      recipientEmail,
    });
  } catch (error) {
    console.error("Failed to send activation email:", error);
    return NextResponse.json(
      { error: "Failed to send activation email. Check email credentials or try again." },
      { status: 500 }
    );
  }
}

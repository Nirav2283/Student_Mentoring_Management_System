import nodemailer from "nodemailer";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { generateUniqueSID, SchemaCodes } from "@/app/lib/schemaCodes";
import type { PlanSnapshotData } from "@/app/lib/billingSchema";
import { getMentoraSellerDetails } from "@/app/lib/billingServer";
import { buildInvoicePdfBuffer } from "@/app/lib/invoicePdf";
import {
  escapeEmailHtml,
  getMentoraLogoAttachment,
  mentoraEmailTemplate,
} from "@/app/lib/emailTemplate";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sid } = await context.params;
    const order = await prisma.billingOrders.findUnique({
      where: { OrderSID: sid },
      include: {
        ManualPayments: {
          where: { Status: "VERIFIED" },
          orderBy: { ReceivedAt: "desc" },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const snap = order.PlanSnapshot as unknown as PlanSnapshotData & {
      issueDate?: string;
      dueDate?: string;
    };

    const pdfBuffer = await buildInvoicePdfBuffer({
      invoiceNumber: order.InvoiceNumber,
      orderSid: order.OrderSID,
      status: order.Status,
      buyerInstitution: order.BuyerInstitution,
      buyerName: order.BuyerName,
      buyerEmail: order.BuyerEmailNormalized,
      buyerPhone: order.BuyerPhone,
      issueDate: snap?.issueDate || order.CreatedAt.toISOString(),
      dueDate: snap?.dueDate || order.CreatedAt.toISOString(),
      termStartsAt: order.TermStartsAt?.toISOString() || null,
      termEndsAt: order.TermEndsAt?.toISOString() || null,
      amountDueMinor: order.AmountDueMinor,
      notes: order.Notes,
      paymentInstructions: order.PaymentInstructions,
      snapshot: snap,
      seller: getMentoraSellerDetails(),
      verifiedPayments: order.ManualPayments.map((p) => ({
        receiptNumber: p.ReceiptNumber,
        method: p.Method,
        reference: p.Reference,
        amountMinor: p.AmountMinor,
        receivedAt: p.ReceivedAt.toISOString(),
      })),
    });

    const subject = `Invoice ${order.InvoiceNumber} from Mentora — ${order.BuyerInstitution}`;
    const amountStr = `Rs. ${Math.round(order.AmountDueMinor / 100).toLocaleString("en-IN")}`;
    const html = mentoraEmailTemplate({
      preheader: `Invoice ${order.InvoiceNumber} for ${order.BuyerInstitution}`,
      footerNote: "Sent by Mentora Super Admin.",
      body: `
        <p style="margin:0 0 12px; font-size:15px; color:#374151;">
          Dear <strong>${escapeEmailHtml(order.BuyerName)}</strong>,
        </p>
        <p style="margin:0 0 12px; font-size:15px; color:#374151;">
          Please find attached invoice <strong>${escapeEmailHtml(order.InvoiceNumber)}</strong> for <strong>${escapeEmailHtml(order.BuyerInstitution)}</strong> (${escapeEmailHtml(snap?.planName || "Standard")} Plan &middot; ${escapeEmailHtml(snap?.billingCycle || "Yearly")} &middot; ${escapeEmailHtml(amountStr)}).
        </p>
        <p style="margin:0; font-size:14px; color:#6b7280;">
          Status: <strong>${escapeEmailHtml(order.Status)}</strong>
        </p>
      `,
    });

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Mentora" <${process.env.EMAIL_USER}>`,
      to: order.BuyerEmailNormalized,
      subject,
      html,
      attachments: [
        ...getMentoraLogoAttachment(),
        {
          filename: `${order.InvoiceNumber}.pdf`,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });

    await prisma.notificationOutbox.create({
      data: {
        OutboxSID: generateUniqueSID(SchemaCodes.NotificationOutbox),
        DedupeKey: generateUniqueSID("DED"),
        CollegeID: order.CollegeID,
        EventType: "INVOICE_EMAIL",
        RecipientEmail: order.BuyerEmailNormalized,
        Payload: {
          audience: "INVOICE",
          collegeName: order.BuyerInstitution,
          invoiceNumber: order.InvoiceNumber,
          subject,
        },
        Status: "SENT",
        SentAt: new Date(),
        UpdatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      recipientEmail: order.BuyerEmailNormalized,
    });
  } catch (error) {
    console.error("Failed to email invoice PDF:", error);
    return NextResponse.json(
      { error: "Failed to email invoice. Check email credentials." },
      { status: 500 }
    );
  }
}

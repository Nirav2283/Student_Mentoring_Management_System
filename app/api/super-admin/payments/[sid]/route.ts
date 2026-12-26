import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { generateUniqueSID, SchemaCodes } from "@/app/lib/schemaCodes";
import {
  computeInvoiceTotals,
  type PlanSnapshotData,
} from "@/app/lib/billingSchema";

const updatePaymentSchema = z.object({
  method: z.enum([
    "UPI",
    "NEFT",
    "RTGS",
    "IMPS",
    "CHEQUE",
    "BANK_TRANSFER",
    "CASH",
  ]),
  amountInr: z.coerce.number().int().min(1, "Amount must be at least ₹1"),
  reference: z.string().trim().max(120).optional().nullable(),
  bankName: z.string().trim().max(120).optional().nullable(),
  receivedAt: z.string().trim().min(1, "Received date is required"),
  proofNote: z.string().trim().max(500).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sid } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updatePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment data" },
        { status: 400 }
      );
    }

    const existing = await prisma.manualPayments.findUnique({
      where: { PaymentSID: sid },
      include: {
        BillingOrders: {
          include: { ManualPayments: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Payment record not found" },
        { status: 404 }
      );
    }

    const data = parsed.data;
    const receivedAt = new Date(data.receivedAt);
    if (Number.isNaN(receivedAt.getTime())) {
      return NextResponse.json(
        { error: "Please provide a valid date" },
        { status: 400 }
      );
    }

    const nextAmountMinor = data.amountInr * 100;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.manualPayments.update({
        where: { PaymentID: existing.PaymentID },
        data: {
          Method: data.method,
          AmountMinor: nextAmountMinor,
          Reference: data.reference?.trim() || null,
          BankName: data.bankName?.trim() || null,
          ReceivedAt: receivedAt,
          ProofNote: data.proofNote?.trim() || null,
          Remarks: data.remarks?.trim() || null,
          UpdatedAt: now,
        },
      });

      const order = existing.BillingOrders;
      const verifiedMinor = order.ManualPayments.reduce((sum, p) => {
        if (p.PaymentID === existing.PaymentID) {
          return sum + (existing.Status === "VERIFIED" ? nextAmountMinor : 0);
        }
        return sum + (p.Status === "VERIFIED" ? p.AmountMinor : 0);
      }, 0);

      const nextOrderStatus =
        verifiedMinor >= order.AmountDueMinor
          ? "PAID"
          : verifiedMinor > 0
            ? "PARTIAL"
            : "INVOICED";

      await tx.billingOrders.update({
        where: { OrderID: order.OrderID },
        data: { Status: nextOrderStatus, UpdatedAt: now },
      });

      await tx.subscriptionAuditLogs.create({
        data: {
          AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
          ActorUserID: sessionUser.UserID,
          ActorRole: "SUPER_ADMIN",
          CollegeID: order.CollegeID,
          OrderID: order.OrderID,
          Action: "MANUAL_PAYMENT_UPDATED",
          Reason: `Updated payment ${existing.ReceiptNumber || existing.PaymentSID}`,
        },
      });

      return { payment, nextOrderStatus };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to update payment:", error);
    return NextResponse.json(
      { error: "Failed to update payment" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sid } = await context.params;
    const existing = await prisma.manualPayments.findUnique({
      where: { PaymentSID: sid },
      include: {
        BillingOrders: {
          include: { ManualPayments: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Payment record not found" },
        { status: 404 }
      );
    }

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      // Clear any self-referencing reversal pointer
      await tx.manualPayments.updateMany({
        where: { ReversesPaymentID: existing.PaymentID },
        data: { ReversesPaymentID: null },
      });

      await tx.manualPayments.delete({
        where: { PaymentID: existing.PaymentID },
      });

      const order = existing.BillingOrders;
      const remainingVerifiedMinor = order.ManualPayments.filter(
        (p) => p.PaymentID !== existing.PaymentID && p.Status === "VERIFIED"
      ).reduce((sum, p) => sum + p.AmountMinor, 0);

      const snap = (order.PlanSnapshot || {}) as unknown as PlanSnapshotData;
      const totals = computeInvoiceTotals(
        snap,
        order.AmountDueMinor,
        remainingVerifiedMinor
      );

      const nextOrderStatus =
        totals.balanceDueInr <= 0
          ? "PAID"
          : totals.paidInr > 0 || totals.tdsInr > 0
            ? "PARTIAL"
            : "INVOICED";

      await tx.billingOrders.update({
        where: { OrderID: order.OrderID },
        data: { Status: nextOrderStatus, UpdatedAt: now },
      });

      await tx.subscriptionAuditLogs.create({
        data: {
          AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
          ActorUserID: sessionUser.UserID,
          ActorRole: "SUPER_ADMIN",
          CollegeID: order.CollegeID,
          OrderID: order.OrderID,
          Action: "MANUAL_PAYMENT_DELETED",
          Reason: `Deleted payment ${existing.ReceiptNumber || existing.PaymentSID}`,
          Metadata: {
            deletedPaymentSid: existing.PaymentSID,
            amountMinor: existing.AmountMinor,
            nextOrderStatus,
          },
        },
      });

      return { nextOrderStatus };
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Failed to delete payment:", error);
    return NextResponse.json(
      { error: "Failed to delete payment" },
      { status: 500 }
    );
  }
}

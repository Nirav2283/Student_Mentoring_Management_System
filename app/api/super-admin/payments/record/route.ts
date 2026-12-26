import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { generateUniqueSID, SchemaCodes } from "@/app/lib/schemaCodes";
import {
  generateReceiptNumber,
  recordManualPaymentSchema,
} from "@/app/lib/billingSchema";
import { applyPaidOrderToExistingCollege } from "@/app/lib/billingServer";

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = recordManualPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const order = await prisma.billingOrders.findUnique({
      where: { OrderSID: data.orderSid },
      include: { ManualPayments: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Billing order not found" }, { status: 404 });
    }

    const receivedAt = new Date(data.receivedAt);
    if (Number.isNaN(receivedAt.getTime())) {
      return NextResponse.json({ error: "Invalid payment date" }, { status: 400 });
    }

    const amountMinor = data.amountInr * 100;
    const now = new Date();
    const isVerified = Boolean(data.verifyImmediately);

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.manualPayments.create({
        data: {
          PaymentSID: generateUniqueSID(SchemaCodes.ManualPayment),
          OrderID: order.OrderID,
          Method: data.method,
          AmountMinor: amountMinor,
          Currency: "INR",
          Reference: data.reference?.trim() || null,
          BankName: data.bankName?.trim() || null,
          IdempotencyKey: generateUniqueSID("IDP"),
          ReceivedAt: receivedAt,
          ProofNote: data.proofNote?.trim() || null,
          Remarks: data.remarks?.trim() || null,
          Status: isVerified ? "VERIFIED" : "PENDING",
          ReceiptNumber: isVerified ? generateReceiptNumber() : null,
          RecordedByUserID: sessionUser.UserID,
          VerifiedByUserID: isVerified ? sessionUser.UserID : null,
          VerifiedAt: isVerified ? now : null,
          UpdatedAt: now,
        },
      });

      const allVerifiedMinor =
        order.ManualPayments.filter((p) => p.Status === "VERIFIED").reduce(
          (sum, p) => sum + p.AmountMinor,
          0
        ) + (isVerified ? amountMinor : 0);

      let nextOrderStatus = order.Status;
      if (allVerifiedMinor >= order.AmountDueMinor) {
        nextOrderStatus = "PAID";
      } else if (allVerifiedMinor > 0) {
        nextOrderStatus = "PARTIAL";
      }

      if (nextOrderStatus !== order.Status) {
        await tx.billingOrders.update({
          where: { OrderID: order.OrderID },
          data: {
            Status: nextOrderStatus,
            UpdatedAt: now,
          },
        });
      }

      let planApplied = false;
      if (nextOrderStatus === "PAID" && order.CollegeID && !order.AppliedAt) {
        planApplied = await applyPaidOrderToExistingCollege({
          tx,
          order: {
            OrderID: order.OrderID,
            CollegeID: order.CollegeID,
            InvoiceNumber: order.InvoiceNumber,
            PlanSnapshot: order.PlanSnapshot,
            TermStartsAt: order.TermStartsAt,
            TermEndsAt: order.TermEndsAt,
            AppliedAt: order.AppliedAt,
          },
          actorUserId: sessionUser.UserID,
          now,
        });
      }

      await tx.subscriptionAuditLogs.create({
        data: {
          AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
          ActorUserID: sessionUser.UserID,
          ActorRole: "SUPER_ADMIN",
          CollegeID: order.CollegeID,
          OrderID: order.OrderID,
          Action: isVerified ? "MANUAL_PAYMENT_VERIFIED" : "MANUAL_PAYMENT_RECORDED",
          Reason: `${data.method} payment of ₹${data.amountInr.toLocaleString("en-IN")} recorded`,
          Metadata: {
            paymentSid: payment.PaymentSID,
            receiptNumber: payment.ReceiptNumber,
            nextOrderStatus,
          },
        },
      });

      return { payment, nextOrderStatus, planApplied };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to record manual payment:", error);
    return NextResponse.json(
      { error: "Failed to record manual payment" },
      { status: 500 }
    );
  }
}

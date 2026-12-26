import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { generateUniqueSID, SchemaCodes } from "@/app/lib/schemaCodes";
import { generateReceiptNumber } from "@/app/lib/billingSchema";
import { applyPaidOrderToExistingCollege } from "@/app/lib/billingServer";

const verifySchema = z.object({
  action: z.enum(["VERIFY", "REJECT"]),
  remarks: z.string().trim().max(500).optional(),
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
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid verification action" }, { status: 400 });
    }

    const payment = await prisma.manualPayments.findUnique({
      where: { PaymentSID: sid },
      include: {
        BillingOrders: {
          include: { ManualPayments: true },
        },
      },
    });

    if (!payment) {
      return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
    }

    if (payment.Status !== "PENDING") {
      return NextResponse.json(
        { error: `Payment is already ${payment.Status}` },
        { status: 400 }
      );
    }

    const now = new Date();
    const isVerify = parsed.data.action === "VERIFY";

    const updated = await prisma.$transaction(async (tx) => {
      const nextPayment = await tx.manualPayments.update({
        where: { PaymentID: payment.PaymentID },
        data: {
          Status: isVerify ? "VERIFIED" : "REJECTED",
          ReceiptNumber: isVerify ? payment.ReceiptNumber || generateReceiptNumber() : null,
          VerifiedByUserID: sessionUser.UserID,
          VerifiedAt: now,
          Remarks: parsed.data.remarks || payment.Remarks,
          UpdatedAt: now,
        },
      });

      const order = payment.BillingOrders;
      const verifiedMinor = order.ManualPayments.reduce((sum, p) => {
        if (p.PaymentID === payment.PaymentID) {
          return sum + (isVerify ? p.AmountMinor : 0);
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
        data: {
          Status: nextOrderStatus,
          UpdatedAt: now,
        },
      });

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
          Action: isVerify ? "MANUAL_PAYMENT_VERIFIED" : "MANUAL_PAYMENT_REJECTED",
          Reason: `${parsed.data.action} manual payment ${payment.PaymentSID}`,
          Metadata: {
            receiptNumber: nextPayment.ReceiptNumber,
            nextOrderStatus,
          },
        },
      });

      return { payment: nextPayment, nextOrderStatus, planApplied };
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to verify manual payment:", error);
    return NextResponse.json(
      { error: "Failed to update payment verification" },
      { status: 500 }
    );
  }
}

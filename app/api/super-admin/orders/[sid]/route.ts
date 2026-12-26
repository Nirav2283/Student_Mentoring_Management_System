import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import {
  ActivityStatusIds,
  generateUniqueSID,
  SchemaCodes,
} from "@/app/lib/schemaCodes";
import {
  buildPlanSnapshot,
  computeInvoiceTotals,
  type PlanSnapshotData,
} from "@/app/lib/billingSchema";
import { getPlanDtoBySid } from "@/app/lib/billingServer";

const updateOrderSchema = z.object({
  planSid: z.string().trim().min(1).optional(),
  billingCycle: z.enum(["Monthly", "Yearly"]).optional(),
  negotiatedAmountInr: z.coerce.number().int().min(0).max(100000000),
  buyerName: z.string().trim().min(2).max(120),
  buyerInstitution: z.string().trim().min(2).max(180),
  buyerEmail: z.string().trim().email().max(160),
  buyerPhone: z.string().trim().max(30).optional().nullable(),
  issueDate: z.string().trim().min(1),
  dueDate: z.string().trim().min(1),
  termStartsAt: z.string().trim().min(1),
  termEndsAt: z.string().trim().min(1),
  notes: z.string().trim().max(1500).optional().nullable(),
  // Optional legal / GST / PO / TDS metadata
  legalBillingName: z.string().trim().max(180).optional().nullable(),
  billingAddress: z.string().trim().max(300).optional().nullable(),
  billingState: z.string().trim().max(80).optional().nullable(),
  billingPinCode: z.string().trim().max(12).optional().nullable(),
  buyerGstin: z.string().trim().max(20).optional().nullable(),
  poNumber: z.string().trim().max(60).optional().nullable(),
  poDate: z.string().trim().max(30).optional().nullable(),
  quotationNumber: z.string().trim().max(60).optional().nullable(),
  subscriptionType: z.enum(["NEW", "RENEWAL", "UPGRADE"]).optional(),
  gstEnabled: z.boolean().optional(),
  gstRatePercent: z.coerce.number().min(0).max(28).optional(),
  supplyType: z.enum(["INTRA_STATE", "INTER_STATE"]).optional(),
  placeOfSupply: z.string().trim().max(80).optional().nullable(),
  sacCode: z.string().trim().max(16).optional().nullable(),
  reverseCharge: z.boolean().optional(),
  tdsAmountInr: z.coerce.number().int().min(0).max(100000000).optional(),
  tdsCertificateRef: z.string().trim().max(80).optional().nullable(),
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
    const parsed = updateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order update data" },
        { status: 400 }
      );
    }

    const existing = await prisma.billingOrders.findUnique({
      where: { OrderSID: sid },
      include: { ManualPayments: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const data = parsed.data;
    const issueDate = new Date(data.issueDate);
    const dueDate = new Date(data.dueDate);
    const termStartsAt = new Date(data.termStartsAt);
    const termEndsAt = new Date(data.termEndsAt);

    if (termEndsAt <= termStartsAt) {
      return NextResponse.json(
        { error: "Term end date must be after term start date" },
        { status: 400 }
      );
    }

    const oldSnap = (existing.PlanSnapshot || {}) as unknown as PlanSnapshotData & {
      issueDate?: string;
      dueDate?: string;
      demoInquirySid?: string | null;
    };

    let nextSnapshotBase: Record<string, unknown> = {
      ...oldSnap,
      negotiatedPriceInr: data.negotiatedAmountInr,
      issueDate: issueDate.toISOString(),
      dueDate: dueDate.toISOString(),
    };

    const targetPlanSid = data.planSid || oldSnap.planSid;
    const targetCycle = data.billingCycle || oldSnap.billingCycle || "Yearly";

    if (
      targetPlanSid &&
      (targetPlanSid !== oldSnap.planSid || targetCycle !== oldSnap.billingCycle)
    ) {
      const plan = await getPlanDtoBySid(targetPlanSid);
      if (!plan) {
        return NextResponse.json(
          { error: "Selected subscription plan was not found" },
          { status: 404 }
        );
      }
      const rebuilt = buildPlanSnapshot(
        plan,
        targetCycle,
        data.negotiatedAmountInr
      );
      nextSnapshotBase = {
        ...rebuilt,
        issueDate: issueDate.toISOString(),
        dueDate: dueDate.toISOString(),
        demoInquirySid: oldSnap.demoInquirySid || null,
      };
    }

    const mergedLegal = {
      legalBillingName:
        data.legalBillingName !== undefined
          ? data.legalBillingName?.trim() || null
          : oldSnap.legalBillingName ?? null,
      billingAddress:
        data.billingAddress !== undefined
          ? data.billingAddress?.trim() || null
          : oldSnap.billingAddress ?? null,
      billingState:
        data.billingState !== undefined
          ? data.billingState?.trim() || null
          : oldSnap.billingState ?? null,
      billingPinCode:
        data.billingPinCode !== undefined
          ? data.billingPinCode?.trim() || null
          : oldSnap.billingPinCode ?? null,
      buyerGstin:
        data.buyerGstin !== undefined
          ? data.buyerGstin?.trim().toUpperCase() || null
          : oldSnap.buyerGstin ?? null,
      poNumber:
        data.poNumber !== undefined
          ? data.poNumber?.trim() || null
          : oldSnap.poNumber ?? null,
      poDate:
        data.poDate !== undefined
          ? data.poDate?.trim() || null
          : oldSnap.poDate ?? null,
      quotationNumber:
        data.quotationNumber !== undefined
          ? data.quotationNumber?.trim() || null
          : oldSnap.quotationNumber ?? null,
      subscriptionType: data.subscriptionType ?? oldSnap.subscriptionType ?? "NEW",
      gstEnabled:
        data.gstEnabled !== undefined
          ? Boolean(data.gstEnabled)
          : Boolean(oldSnap.gstEnabled),
      gstRatePercent:
        data.gstRatePercent !== undefined
          ? Number(data.gstRatePercent)
          : Number(oldSnap.gstRatePercent ?? 18),
      supplyType: data.supplyType ?? oldSnap.supplyType ?? "INTRA_STATE",
      placeOfSupply:
        data.placeOfSupply !== undefined
          ? data.placeOfSupply?.trim() || null
          : oldSnap.placeOfSupply ?? null,
      sacCode:
        data.sacCode !== undefined
          ? data.sacCode?.trim() || "998314"
          : oldSnap.sacCode ?? "998314",
      reverseCharge:
        data.reverseCharge !== undefined
          ? Boolean(data.reverseCharge)
          : Boolean(oldSnap.reverseCharge),
      tdsAmountInr:
        data.tdsAmountInr !== undefined
          ? Number(data.tdsAmountInr)
          : Number(oldSnap.tdsAmountInr ?? 0),
      tdsCertificateRef:
        data.tdsCertificateRef !== undefined
          ? data.tdsCertificateRef?.trim() || null
          : oldSnap.tdsCertificateRef ?? null,
    };

    const nextSnapshot: PlanSnapshotData = {
      ...(nextSnapshotBase as unknown as PlanSnapshotData),
      ...mergedLegal,
      negotiatedPriceInr: data.negotiatedAmountInr,
      issueDate: issueDate.toISOString(),
      dueDate: dueDate.toISOString(),
      demoInquirySid: oldSnap.demoInquirySid || null,
    };

    const verifiedMinor = existing.ManualPayments.filter(
      (p) => p.Status === "VERIFIED"
    ).reduce((s, p) => s + p.AmountMinor, 0);

    const totals = computeInvoiceTotals(
      nextSnapshot,
      data.negotiatedAmountInr * 100,
      verifiedMinor
    );

    const nextAmountDueMinor = totals.grandTotalInr * 100;
    const nextStatus =
      totals.balanceDueInr <= 0
        ? "PAID"
        : totals.paidInr > 0 || totals.tdsInr > 0
          ? "PARTIAL"
          : "INVOICED";

    const now = new Date();
    const isExpired = termEndsAt <= now;

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.billingOrders.update({
        where: { OrderID: existing.OrderID },
        data: {
          BuyerName: data.buyerName,
          BuyerInstitution: data.buyerInstitution,
          BuyerEmailNormalized: data.buyerEmail.toLowerCase(),
          BuyerPhone: data.buyerPhone?.trim() || null,
          AmountDueMinor: nextAmountDueMinor,
          Status: nextStatus,
          TermStartsAt: termStartsAt,
          TermEndsAt: termEndsAt,
          Notes: data.notes?.trim() || null,
          PlanSnapshot: nextSnapshot as object,
          UpdatedAt: now,
        },
      });

      // Keep linked SubscriptionTerms and College status in sync when Order dates/plan change
      const linkedTerm = await tx.subscriptionTerms.findUnique({
        where: { SourceOrderID: existing.OrderID },
        select: { TermID: true, CollegeID: true, PlanCode: true },
      });

      if (linkedTerm) {
        await tx.subscriptionTerms.update({
          where: { TermID: linkedTerm.TermID },
          data: {
            PlanCode: nextSnapshot.planSid || linkedTerm.PlanCode,
            Snapshot: nextSnapshot as object,
            StartsAt: termStartsAt,
            EndsAt: termEndsAt,
            Status: isExpired ? "EXPIRED" : "ACTIVE",
            ClosedAt: isExpired ? now : null,
            UpdatedAt: now,
          },
        });

        // Only update the college record if no newer active non-expired term exists
        const newerActiveTerm = await tx.subscriptionTerms.findFirst({
          where: {
            CollegeID: linkedTerm.CollegeID,
            TermID: { not: linkedTerm.TermID },
            Status: "ACTIVE",
            EndsAt: { gt: now },
          },
          select: { TermID: true },
        });

        if (!newerActiveTerm) {
          await tx.colleges.update({
            where: { CollegeID: linkedTerm.CollegeID },
            data: isExpired
              ? {
                  SubscriptionEndsAt: termEndsAt,
                  SubscriptionStatus: "EXPIRED",
                  LifecycleStatus: "EXPIRED",
                  ActivityStatusID: ActivityStatusIds.INACTIVE,
                }
              : {
                  SubscriptionEndsAt: termEndsAt,
                  SubscriptionStatus: "ACTIVE",
                  LifecycleStatus: "ACTIVE",
                  ActivityStatusID: ActivityStatusIds.ACTIVE,
                  CleanupEligibleAt: null,
                },
          });
        }
      } else if (existing.CollegeID) {
        // Fallback: if this order is the college's latest applied order without SourceOrderID link
        await tx.colleges.update({
          where: { CollegeID: existing.CollegeID },
          data: isExpired
            ? {
                SubscriptionEndsAt: termEndsAt,
                SubscriptionStatus: "EXPIRED",
                LifecycleStatus: "EXPIRED",
                ActivityStatusID: ActivityStatusIds.INACTIVE,
              }
            : {
                SubscriptionEndsAt: termEndsAt,
              },
        });
      }

      await tx.subscriptionAuditLogs.create({
        data: {
          AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
          ActorUserID: sessionUser.UserID,
          ActorRole: "SUPER_ADMIN",
          CollegeID: existing.CollegeID,
          OrderID: existing.OrderID,
          Action: "BILLING_ORDER_UPDATED",
          Reason: `Updated order ${existing.InvoiceNumber}${isExpired ? " (term expired)" : ""}`,
        },
      });

      return order;
    });

    revalidatePath("/super-admin/dashboard");
    revalidatePath("/super-admin/colleges");
    revalidatePath("/super-admin/orders");
    revalidatePath("/super-admin/invoices");
    revalidatePath("/admin/subscription");

    return NextResponse.json({ order: updated });
  } catch (error) {
    console.error("Failed to update order:", error);
    return NextResponse.json(
      { error: "Failed to update order" },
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
    const existing = await prisma.billingOrders.findUnique({
      where: { OrderSID: sid },
      include: {
        ManualPayments: { select: { PaymentID: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const paymentIds = existing.ManualPayments.map((p) => p.PaymentID);

    await prisma.$transaction(async (tx) => {
      // Clear reversal self-references and delete linked manual payments
      if (paymentIds.length > 0) {
        await tx.manualPayments.updateMany({
          where: { ReversesPaymentID: { in: paymentIds } },
          data: { ReversesPaymentID: null },
        });
        await tx.manualPayments.deleteMany({
          where: { OrderID: existing.OrderID },
        });
      }

      // Detach any activated subscription term so college access stays intact
      await tx.subscriptionTerms.updateMany({
        where: { SourceOrderID: existing.OrderID },
        data: { SourceOrderID: null },
      });

      // Preserve existing audit trail while detaching FK
      await tx.subscriptionAuditLogs.updateMany({
        where: { OrderID: existing.OrderID },
        data: { OrderID: null },
      });

      // Delete order (OwnerActivationInvites cascades automatically)
      await tx.billingOrders.delete({
        where: { OrderID: existing.OrderID },
      });

      await tx.subscriptionAuditLogs.create({
        data: {
          AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
          ActorUserID: sessionUser.UserID,
          ActorRole: "SUPER_ADMIN",
          CollegeID: existing.CollegeID,
          OrderID: null,
          Action: "BILLING_ORDER_DELETED",
          Reason: `Deleted order / invoice ${existing.InvoiceNumber} (${existing.BuyerInstitution})`,
          Metadata: {
            deletedOrderSid: existing.OrderSID,
            invoiceNumber: existing.InvoiceNumber,
            deletedPaymentsCount: paymentIds.length,
          },
        },
      });
    });

    return NextResponse.json({
      success: true,
      invoiceNumber: existing.InvoiceNumber,
    });
  } catch (error) {
    console.error("Failed to delete order:", error);
    return NextResponse.json(
      { error: "Failed to delete order" },
      { status: 500 }
    );
  }
}

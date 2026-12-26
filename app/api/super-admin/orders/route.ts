import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { mapPlanRowToDTO } from "@/app/lib/planSchema";
import { generateUniqueSID, SchemaCodes } from "@/app/lib/schemaCodes";
import {
  buildPlanSnapshot,
  computeInvoiceTotals,
  createBillingOrderSchema,
} from "@/app/lib/billingSchema";
import {
  generateNextInvoiceNumber,
  getPlanDtoBySid,
} from "@/app/lib/billingServer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [orders, plans, inquiries, colleges] = await Promise.all([
      prisma.billingOrders.findMany({
        orderBy: { CreatedAt: "desc" },
        include: {
          ManualPayments: {
            select: {
              PaymentSID: true,
              AmountMinor: true,
              Status: true,
            },
          },
          Colleges: {
            select: {
              CollegeID: true,
              CollegeSID: true,
              CollegeName: true,
              Email: true,
              SubscriptionStatus: true,
            },
          },
          OwnerActivationInvites: {
            orderBy: { CreatedAt: "desc" },
            take: 1,
            select: {
              InviteSID: true,
              ConsumedAt: true,
              ExpiresAt: true,
              RevokedAt: true,
            },
          },
        },
      }),
      prisma.subscriptionPlans.findMany({
        orderBy: [{ DisplayOrder: "asc" }, { PlanID: "asc" }],
      }),
      prisma.demoInquiries.findMany({
        orderBy: { CreatedAt: "desc" },
        take: 100,
        select: {
          DemoInquirySID: true,
          Name: true,
          Role: true,
          Institution: true,
          Email: true,
          MobileNo: true,
          RequestedPlan: true,
          Status: true,
          CollegeID: true,
        },
      }),
      prisma.colleges.findMany({
        orderBy: { CollegeName: "asc" },
        select: {
          CollegeID: true,
          CollegeSID: true,
          CollegeName: true,
          Email: true,
          Phone: true,
        },
      }),
    ]);

    return NextResponse.json({
      orders,
      plans: plans.map(mapPlanRowToDTO),
      inquiries,
      colleges,
    });
  } catch (error) {
    console.error("Failed to fetch orders:", error);
    return NextResponse.json(
      { error: "Failed to load orders" },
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
    const parsed = createBillingOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const plan = await getPlanDtoBySid(data.planSid);
    if (!plan) {
      return NextResponse.json(
        { error: "Selected subscription plan was not found" },
        { status: 404 }
      );
    }

    const snapshot = buildPlanSnapshot(
      plan,
      data.billingCycle,
      data.negotiatedAmountInr
    );

    const issueDate = new Date(data.issueDate);
    const dueDate = new Date(data.dueDate);
    const termStartsAt = new Date(data.termStartsAt);
    const termEndsAt = new Date(data.termEndsAt);

    if (
      Number.isNaN(issueDate.getTime()) ||
      Number.isNaN(dueDate.getTime()) ||
      Number.isNaN(termStartsAt.getTime()) ||
      Number.isNaN(termEndsAt.getTime())
    ) {
      return NextResponse.json(
        { error: "Please provide valid dates" },
        { status: 400 }
      );
    }

    if (termEndsAt <= termStartsAt) {
      return NextResponse.json(
        { error: "Term end date must be after term start date" },
        { status: 400 }
      );
    }

    const snapshotWithMeta = {
      ...snapshot,
      issueDate: issueDate.toISOString(),
      dueDate: dueDate.toISOString(),
      demoInquirySid: data.demoInquirySid || null,
      legalBillingName: data.legalBillingName?.trim() || null,
      billingAddress: data.billingAddress?.trim() || null,
      billingState: data.billingState?.trim() || null,
      billingPinCode: data.billingPinCode?.trim() || null,
      buyerGstin: data.buyerGstin?.trim().toUpperCase() || null,
      poNumber: data.poNumber?.trim() || null,
      poDate: data.poDate?.trim() || null,
      quotationNumber: data.quotationNumber?.trim() || null,
      subscriptionType: data.subscriptionType || "NEW",
      gstEnabled: Boolean(data.gstEnabled),
      gstRatePercent: data.gstEnabled ? Number(data.gstRatePercent ?? 18) : 0,
      supplyType: data.supplyType || "INTRA_STATE",
      placeOfSupply:
        data.placeOfSupply?.trim() || data.billingState?.trim() || null,
      sacCode: data.sacCode?.trim() || "998314",
      reverseCharge: Boolean(data.reverseCharge),
      tdsAmountInr: Number(data.tdsAmountInr ?? 0),
      tdsCertificateRef: data.tdsCertificateRef?.trim() || null,
    };

    const totals = computeInvoiceTotals(snapshotWithMeta, data.negotiatedAmountInr * 100, 0);
    const invoiceNumber = await generateNextInvoiceNumber();

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.billingOrders.create({
        data: {
          OrderSID: generateUniqueSID(SchemaCodes.BillingOrder),
          InvoiceNumber: invoiceNumber,
          OrderType: data.collegeId ? "EXISTING_COLLEGE_PAID" : "NEW_PAID_ONBOARDING",
          CollegeID: data.collegeId ?? null,
          BuyerName: data.buyerName,
          BuyerEmailNormalized: data.buyerEmail.toLowerCase(),
          BuyerInstitution: data.buyerInstitution,
          BuyerPhone: data.buyerPhone?.trim() || null,
          PlanSnapshot: snapshotWithMeta,
          Currency: "INR",
          AmountDueMinor: totals.grandTotalInr * 100,
          Status: totals.balanceDueInr <= 0 ? "PAID" : "INVOICED",
          TermStartsAt: termStartsAt,
          TermEndsAt: termEndsAt,
          Notes: data.notes?.trim() || null,
          PaymentInstructions: data.paymentInstructions?.trim() || null,
          CreatedByUserID: sessionUser.UserID,
          UpdatedAt: new Date(),
        },
      });

      if (data.demoInquirySid) {
        await tx.demoInquiries.updateMany({
          where: { DemoInquirySID: data.demoInquirySid },
          data: {
            Status: "CLOSED",
            RequestedPlan: plan.Name,
          },
        });
      }

      await tx.subscriptionAuditLogs.create({
        data: {
          AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
          ActorUserID: sessionUser.UserID,
          ActorRole: "SUPER_ADMIN",
          CollegeID: data.collegeId ?? null,
          OrderID: created.OrderID,
          Action: "BILLING_ORDER_CREATED",
          Reason: `Created order for ${data.buyerInstitution} (${plan.Name} - ₹${data.negotiatedAmountInr.toLocaleString("en-IN")})`,
          Metadata: {
            invoiceNumber: created.InvoiceNumber,
            listPriceInr: snapshot.listPriceInr,
            negotiatedPriceInr: data.negotiatedAmountInr,
          },
        },
      });

      return created;
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    console.error("Failed to create order:", error);
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { generateUniqueSID, SchemaCodes } from "@/app/lib/schemaCodes";
import {
  buildPlanSnapshot,
  createBillingOrderSchema,
} from "@/app/lib/billingSchema";
import {
  generateNextInvoiceNumber,
  getPlanDtoBySid,
} from "@/app/lib/billingServer";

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
        { error: parsed.error.issues[0]?.message || "Invalid billing order data" },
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
          PlanSnapshot: {
            ...snapshot,
            issueDate: issueDate.toISOString(),
            dueDate: dueDate.toISOString(),
            demoInquirySid: data.demoInquirySid || null,
          },
          Currency: "INR",
          AmountDueMinor: data.negotiatedAmountInr * 100,
          Status: data.negotiatedAmountInr === 0 ? "PAID" : "INVOICED",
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
          Reason: `Created deal for ${data.buyerInstitution} (${plan.Name} - ₹${data.negotiatedAmountInr.toLocaleString("en-IN")})`,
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
    console.error("Failed to create billing order:", error);
    return NextResponse.json(
      { error: "Failed to create billing order" },
      { status: 500 }
    );
  }
}

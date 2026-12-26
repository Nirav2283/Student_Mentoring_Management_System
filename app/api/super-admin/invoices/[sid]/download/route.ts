import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import type { PlanSnapshotData } from "@/app/lib/billingSchema";
import { getMentoraSellerDetails } from "@/app/lib/billingServer";
import { buildInvoicePdfBuffer } from "@/app/lib/invoicePdf";

export const dynamic = "force-dynamic";

export async function GET(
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

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${order.InvoiceNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to generate invoice PDF:", error);
    return NextResponse.json(
      { error: "Failed to generate invoice PDF" },
      { status: 500 }
    );
  }
}

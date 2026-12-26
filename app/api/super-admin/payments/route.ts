import { NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [payments, orders] = await Promise.all([
      prisma.manualPayments.findMany({
        orderBy: { CreatedAt: "desc" },
        include: {
          BillingOrders: {
            select: {
              OrderSID: true,
              InvoiceNumber: true,
              BuyerInstitution: true,
              BuyerName: true,
              BuyerEmailNormalized: true,
              AmountDueMinor: true,
              Status: true,
              PlanSnapshot: true,
            },
          },
        },
      }),
      prisma.billingOrders.findMany({
        orderBy: { CreatedAt: "desc" },
        include: {
          ManualPayments: {
            select: {
              AmountMinor: true,
              Status: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({ payments, orders });
  } catch (error) {
    console.error("Failed to fetch payments:", error);
    return NextResponse.json(
      { error: "Failed to load payments" },
      { status: 500 }
    );
  }
}

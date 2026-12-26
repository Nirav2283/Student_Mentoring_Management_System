import { NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { getMentoraSellerDetails } from "@/app/lib/billingServer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const orders = await prisma.billingOrders.findMany({
      orderBy: { CreatedAt: "desc" },
      include: {
        ManualPayments: {
          orderBy: { CreatedAt: "desc" },
        },
        Colleges: {
          select: {
            CollegeSID: true,
            CollegeName: true,
            CollegeCode: true,
            Email: true,
          },
        },
      },
    });

    return NextResponse.json({
      invoices: orders,
      seller: getMentoraSellerDetails(),
    });
  } catch (error) {
    console.error("Failed to fetch invoices:", error);
    return NextResponse.json(
      { error: "Failed to load invoices" },
      { status: 500 }
    );
  }
}

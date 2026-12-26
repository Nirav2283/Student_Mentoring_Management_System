import { NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "ADMIN" || !sessionUser.CollegeID) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const featureCheck = await checkFeatureAccess(
      sessionUser.CollegeID,
      "featEmailReminders",
      "Email History"
    );
    if (!featureCheck.allowed) {
      return NextResponse.json({ error: featureCheck.message }, { status: 403 });
    }

    const history = await prisma.notificationOutbox.findMany({
      where: {
        CollegeID: sessionUser.CollegeID,
        EventType: { startsWith: "ADMIN_" },
      },
      orderBy: { CreatedAt: "desc" },
      take: 300,
    });

    return NextResponse.json({ history });
  } catch (error) {
    console.error("Failed to fetch admin email history:", error);
    return NextResponse.json(
      { error: "Failed to load email history" },
      { status: 500 }
    );
  }
}

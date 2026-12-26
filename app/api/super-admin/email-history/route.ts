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

    const history = await prisma.notificationOutbox.findMany({
      orderBy: { CreatedAt: "desc" },
      take: 300,
      include: {
        Colleges: {
          select: { CollegeName: true },
        },
      },
    });

    return NextResponse.json({ history });
  } catch (error) {
    console.error("Failed to fetch email history:", error);
    return NextResponse.json(
      { error: "Failed to load email history" },
      { status: 500 }
    );
  }
}

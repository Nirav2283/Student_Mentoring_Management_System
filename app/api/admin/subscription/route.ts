import { NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { syncExpiredSubscriptions } from "@/app/lib/billingServer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "ADMIN" || !sessionUser.CollegeID) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const collegeId = sessionUser.CollegeID;
    await syncExpiredSubscriptions(collegeId);

    const [
      college,
      activeTerm,
      billingOrders,
      institutesCount,
      departmentsCount,
      studentsCount,
      mentorsCount,
    ] = await Promise.all([
      prisma.colleges.findUnique({
        where: { CollegeID: collegeId },
        select: {
          CollegeSID: true,
          CollegeName: true,
          SubscriptionStatus: true,
          SubscriptionEndsAt: true,
        },
      }),
      prisma.subscriptionTerms.findFirst({
        where: { CollegeID: collegeId, Status: "ACTIVE" },
        orderBy: { CreatedAt: "desc" },
      }),
      prisma.billingOrders.findMany({
        where: { CollegeID: collegeId },
        orderBy: { CreatedAt: "desc" },
        include: {
          ManualPayments: {
            orderBy: { CreatedAt: "desc" },
          },
        },
      }),
      prisma.institutes.count({ where: { CollegeID: collegeId } }),
      prisma.departments.count({ where: { CollegeID: collegeId } }),
      prisma.students.count({ where: { CollegeID: collegeId } }),
      prisma.mentors.count({ where: { CollegeID: collegeId } }),
    ]);

    return NextResponse.json({
      college,
      activeTerm,
      usage: {
        institutes: institutesCount,
        departments: departmentsCount,
        students: studentsCount,
        mentors: mentorsCount,
      },
      history: billingOrders,
    });
  } catch (error) {
    console.error("Failed to fetch admin subscription:", error);
    return NextResponse.json(
      { error: "Failed to load subscription details" },
      { status: 500 }
    );
  }
}

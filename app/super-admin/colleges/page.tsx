import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { syncExpiredSubscriptions } from "@/app/lib/billingServer";
import { ActivityStatusIds } from "@/app/lib/schemaCodes";
import { CollegesClient } from "./CollegesClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminCollegesPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  await syncExpiredSubscriptions();

  const rows = await prisma.colleges.findMany({
    orderBy: { CreatedAt: "desc" },
    select: {
      CollegeSID: true,
      CollegeName: true,
      CollegeCode: true,
      ActivityStatusID: true,
      SubscriptionStatus: true,
      _count: {
        select: {
          Students: true,
          Mentors: true,
        },
      },
    },
  });

  const colleges = rows.map((c) => ({
    CollegeSID: c.CollegeSID,
    CollegeName: c.CollegeName,
    CollegeCode: c.CollegeCode,
    IsActive: c.ActivityStatusID === ActivityStatusIds.ACTIVE,
    SubscriptionStatus: c.SubscriptionStatus,
    studentCount: c._count.Students,
    mentorCount: c._count.Mentors,
  }));

  return <CollegesClient initialColleges={colleges} />;
}

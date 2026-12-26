import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { DemoInquiriesClient } from "./DemoInquiriesClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminDemoInquiriesPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  const rows = await prisma.demoInquiries.findMany({
    orderBy: { CreatedAt: "desc" },
    select: {
      DemoInquirySID: true,
      Name: true,
      Role: true,
      Institution: true,
      Email: true,
      MobileNo: true,
      Message: true,
      RequestedPlan: true,
      Status: true,
      CreatedAt: true,
    },
  });

  const inquiries = rows.map((row) => ({
    ...row,
    Status: (row.Status === "CONTACTED" || row.Status === "CLOSED"
      ? row.Status
      : "NEW") as "NEW" | "CONTACTED" | "CLOSED",
    CreatedAt: row.CreatedAt.toISOString(),
  }));

  return <DemoInquiriesClient initialInquiries={inquiries} />;
}

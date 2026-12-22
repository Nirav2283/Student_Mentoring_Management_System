import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { mapPlanRowToDTO } from "@/app/lib/planSchema";
import { PlansClient } from "./PlansClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminSubscriptionsPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  const rows = await prisma.subscriptionPlans.findMany({
    orderBy: [{ DisplayOrder: "asc" }, { PlanID: "asc" }],
  });

  return <PlansClient initialPlans={rows.map(mapPlanRowToDTO)} />;
}

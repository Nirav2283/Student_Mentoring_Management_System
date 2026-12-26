import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { getCollegeEntitlements } from "@/app/lib/planEntitlements";
import { FeatureLockedNotice } from "@/app/components/LimitReachedModal";
import { AdminEmailHistoryClient } from "./AdminEmailHistoryClient";

export const dynamic = "force-dynamic";

export default async function AdminEmailHistoryPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "ADMIN") {
    redirect("/login");
  }

  const entitlements = await getCollegeEntitlements(sessionUser.CollegeID);
  if (!entitlements.features.featEmailReminders) {
    return (
      <FeatureLockedNotice
        featureName="Email History"
        planName={entitlements.planName}
        hasActivePlan={entitlements.hasActivePlan}
      />
    );
  }

  return <AdminEmailHistoryClient />;
}

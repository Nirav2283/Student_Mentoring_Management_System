import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { getCollegeEntitlements } from "@/app/lib/planEntitlements";
import { FeatureLockedNotice } from "@/app/components/LimitReachedModal";
import { AdminEmailCenterClient } from "./AdminEmailCenterClient";

export const dynamic = "force-dynamic";

export default async function AdminEmailsPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "ADMIN") {
    redirect("/login");
  }

  const entitlements = await getCollegeEntitlements(sessionUser.CollegeID);
  if (!entitlements.features.featEmailReminders) {
    return (
      <FeatureLockedNotice
        featureName="Email Center"
        planName={entitlements.planName}
        hasActivePlan={entitlements.hasActivePlan}
      />
    );
  }

  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading email center...
        </div>
      }
    >
      <AdminEmailCenterClient />
    </Suspense>
  );
}

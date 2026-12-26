import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { getCollegeEntitlements } from "@/app/lib/planEntitlements";
import { FeatureLockedNotice } from "@/app/components/LimitReachedModal";
import CsvImportClient from "@/app/components/CsvImportClient";

export default async function ImportMentorsPage() {
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") {
    redirect("/login");
  }

  const entitlements = await getCollegeEntitlements(user.CollegeID);
  if (!entitlements.features.featCsvImport) {
    return (
      <FeatureLockedNotice
        featureName="CSV Bulk Import"
        planName={entitlements.planName}
        hasActivePlan={entitlements.hasActivePlan}
      />
    );
  }

  return (
    <CsvImportClient
      mode="mentor"
      backHref="/admin/mentors"
      backLabel="Back to Mentor Directory"
      currentCount={entitlements.usage.mentors}
      limit={entitlements.limits.maxMentors}
      planName={entitlements.planName}
      hasActivePlan={entitlements.hasActivePlan}
    />
  );
}

import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { PaymentsClient } from "./PaymentsClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminPaymentsPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">Loading payments...</div>
      }
    >
      <PaymentsClient />
    </Suspense>
  );
}

import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { EmailCenterClient } from "./EmailCenterClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminEmailsPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">
          Loading email center...
        </div>
      }
    >
      <EmailCenterClient />
    </Suspense>
  );
}

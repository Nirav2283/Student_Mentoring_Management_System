import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { EmailHistoryClient } from "./EmailHistoryClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminEmailHistoryPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  return <EmailHistoryClient />;
}

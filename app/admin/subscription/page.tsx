import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { SubscriptionClient } from "./SubscriptionClient";

export const dynamic = "force-dynamic";

export default async function AdminSubscriptionPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "ADMIN") {
    redirect("/login");
  }

  return <SubscriptionClient />;
}

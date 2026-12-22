import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { CreatePlanClient } from "./CreatePlanClient";

export const dynamic = "force-dynamic";

export default async function CreateSubscriptionPlanPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  return <CreatePlanClient />;
}

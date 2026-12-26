import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { CreateOrderClient } from "./CreateOrderClient";

export const dynamic = "force-dynamic";

export default async function CreateOrderPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-muted-foreground">Loading form...</div>
      }
    >
      <CreateOrderClient />
    </Suspense>
  );
}

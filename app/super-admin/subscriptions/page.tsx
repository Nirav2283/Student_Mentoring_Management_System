import React from "react";
import { redirect } from "next/navigation";
import { CreditCard } from "lucide-react";
import { getSessionUser } from "@/app/lib/auth";
import { Card, CardContent } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";

export default async function SuperAdminSubscriptionsPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          Subscription &amp; Plan Management
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure pricing tiers, college trials, renewals, and billing controls.
        </p>
      </div>

      <Card>
        <CardContent className="p-12 sm:p-16 flex flex-col items-center justify-center text-center space-y-4">
          <div className="size-14 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-foreground">
            <CreditCard className="size-7" />
          </div>
          <Badge variant="warning" className="font-bold uppercase tracking-wider">
            Coming Soon
          </Badge>
          <h2 className="text-2xl font-black text-foreground">
            Subscriptions &amp; Plans Coming Soon
          </h2>
          <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
            Plan creation, trial expiry controls, and Razorpay billing integration will be available here soon.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

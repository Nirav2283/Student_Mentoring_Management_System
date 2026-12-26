import React from "react";
import { redirect } from "next/navigation";
import { AlertTriangle, LogOut } from "lucide-react";
import { getSessionUser, isCollegeAccessBlocked } from "@/app/lib/auth";
import { Logout } from "@/app/actions/logout";
import { Card, CardContent } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function WorkspaceSuspendedPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    redirect("/login");
  }

  if (
    sessionUser.Role === "SUPER_ADMIN" ||
    !isCollegeAccessBlocked(sessionUser.college)
  ) {
    if (sessionUser.Role === "ADMIN") redirect("/admin/dashboard");
    if (sessionUser.Role === "MENTOR") redirect("/mentor/dashboard");
    if (sessionUser.Role === "STUDENT") redirect("/student/dashboard");
    redirect("/super-admin/dashboard");
  }

  const status = (
    sessionUser.college?.SubscriptionStatus || "SUSPENDED"
  ).toUpperCase();

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
      <Card className="w-full max-w-md rounded-2xl shadow-lg">
        <CardContent className="p-8 text-center space-y-5">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertTriangle className="size-7" />
          </div>

          <div className="space-y-2">
            <Badge variant="destructive">{status}</Badge>
            <h1 className="text-xl font-bold text-foreground">
              Workspace Temporarily Unavailable
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Access for{" "}
              <span className="font-semibold text-foreground">
                {sessionUser.college?.CollegeName || "your institution"}
              </span>{" "}
              is currently paused
              {status === "CANCELLED"
                ? " because the subscription has been cancelled."
                : " due to a pending subscription payment or administrative hold."}
            </p>
            <p className="text-xs text-muted-foreground">
              Your mentoring records are safe. Please contact your College Administrator to restore access.
            </p>
          </div>

          <form action={Logout}>
            <Button type="submit" variant="outline" className="w-full gap-2">
              <LogOut className="size-4" />
              Sign Out
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

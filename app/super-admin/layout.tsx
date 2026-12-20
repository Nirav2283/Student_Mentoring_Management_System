import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { getSessionUser } from "@/app/lib/auth";
import { Logout } from "@/app/actions/logout";
import { Button } from "@/app/components/ui/button";
import { SuperAdminNav } from "./SuperAdminNav";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getSessionUser();

  if (!sessionUser) {
    redirect("/login");
  }

  if (sessionUser.Role !== "SUPER_ADMIN") {
    if (sessionUser.Role === "ADMIN") redirect("/admin/dashboard");
    if (sessionUser.Role === "MENTOR") redirect("/mentor/dashboard");
    if (sessionUser.Role === "STUDENT") redirect("/student/dashboard");
    redirect("/login");
  }

  return (
    <div className="font-sans bg-background text-foreground min-h-screen flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 border-r border-border bg-card flex-col justify-between p-5">
        <div className="space-y-8">
          <div className="px-2">
            <img
              src="/Mentora.png"
              alt="Mentora"
              className="h-9 w-auto object-contain object-left"
            />
            <span className="mt-2 inline-block rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-foreground">
              Super Admin
            </span>
          </div>

          <SuperAdminNav />
        </div>

        <form action={Logout}>
          <Button
            variant="outline"
            className="w-full gap-2 text-muted-foreground hover:text-destructive hover:border-destructive/50 hover:bg-destructive/5"
          >
            <LogOut className="size-4" />
            Sign Out
          </Button>
        </form>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-foreground">
              Super Admin Console
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right leading-tight">
              <div className="text-sm font-bold text-foreground">
                {sessionUser.Name}
              </div>
              <div className="text-xs text-muted-foreground">
                {sessionUser.Email}
              </div>
            </div>
            <form action={Logout} className="md:hidden">
              <Button variant="outline" size="sm" className="gap-1.5">
                <LogOut className="size-3.5" />
                Sign Out
              </Button>
            </form>
          </div>
        </header>

        <main className="flex-1 p-6 sm:p-8">{children}</main>
      </div>
    </div>
  );
}

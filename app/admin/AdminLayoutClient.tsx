"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNavProgress } from "@/app/components/NavigationProgress";
import AdminAiChat from "@/app/components/AdminAiChat";
import { PlanEntitlementsProvider } from "@/app/components/PlanEntitlementsProvider";
import type { CollegeEntitlements } from "@/app/lib/entitlementTypes";
import { Logout } from "../actions/logout";
import { Button } from "@/app/components/ui/button";
import { Separator } from "@/app/components/ui/separator";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import {
  LayoutDashboard, Users, UserPlus, UserCheck, BarChart3, Settings, LogOut, Menu, X, GraduationCap, Building2, Landmark, CreditCard, Mail, History,
} from "lucide-react";

const NavItem = ({ icon: Icon, label, href, onClick }: { icon: any; label: string; href: string; onClick?: () => void }) => {
  const pathname = usePathname();
  const isActive = pathname === href;

  return (
    <Link href={href} prefetch={true} onClick={onClick} className="block w-full">
      <Button
        variant={isActive ? "default" : "ghost"}
        className={`w-full justify-start gap-3 h-10 ${isActive ? "" : "text-muted-foreground hover:text-foreground"}`}
      >
        <Icon className="size-[18px]" />
        <span>{label}</span>
      </Button>
    </Link>
  );
};

function AdminLayoutContent({
  children,
  user,
  entitlements,
}: {
  children: React.ReactNode;
  user: any;
  entitlements: CollegeEntitlements;
}) {
  const { startNavigation } = useNavProgress();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeMobileMenu = () => setMobileMenuOpen(false);
  const features = entitlements.features;

  const sidebarContent = (
    <>
      <div className="flex flex-col gap-8 flex-1 overflow-y-auto no-scrollbar">
        {/* Logo Section */}
        <div className="flex items-center px-2">
          <img src="/Mentora.png" alt="Mentora" className="h-10 w-auto object-contain object-left" />
        </div>

        {/* Navigation Links */}
        <nav className="flex flex-col gap-1">
          <NavItem icon={LayoutDashboard} label="Dashboard" href="/admin/dashboard" onClick={closeMobileMenu} />
          <NavItem icon={Landmark} label="Institutes & Programs" href="/admin/institutes" onClick={closeMobileMenu} />
          <NavItem icon={Building2} label="Departments" href="/admin/departments" onClick={closeMobileMenu} />

          <p className="px-3 mt-6 mb-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Student Management
          </p>
          <NavItem icon={Users} label="Student List" href="/admin/students" onClick={closeMobileMenu} />
          <NavItem icon={UserPlus} label="Add New Student" href="/admin/students/add" onClick={closeMobileMenu} />
          <NavItem icon={GraduationCap} label="Batch Promotion" href="/admin/students/promote" onClick={closeMobileMenu} />

          <p className="px-3 mt-6 mb-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Mentor Management
          </p>
          <NavItem icon={Users} label="Mentor List" href="/admin/mentors" onClick={closeMobileMenu} />
          <NavItem icon={UserPlus} label="Add New Mentor" href="/admin/mentors/add" onClick={closeMobileMenu} />
          {features.featMentorMapping && (
            <NavItem icon={UserCheck} label="Assign Mentor" href="/admin/mentors/assignmentor" onClick={closeMobileMenu} />
          )}

          {features.featEmailReminders && (
            <>
              <p className="px-3 mt-6 mb-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Communication
              </p>
              <NavItem icon={Mail} label="Email Center" href="/admin/emails" onClick={closeMobileMenu} />
              <NavItem icon={History} label="Email History" href="/admin/email-history" onClick={closeMobileMenu} />
            </>
          )}

          <p className="px-3 mt-6 mb-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Analysis
          </p>
          {features.featReportsAnalytics && (
            <NavItem icon={BarChart3} label="Reporting & Stats" href="/admin/reports" onClick={closeMobileMenu} />
          )}
          <NavItem icon={CreditCard} label="Plan & Billing" href="/admin/subscription" onClick={closeMobileMenu} />
          <NavItem icon={Settings} label="Settings" href="/admin/settings" onClick={closeMobileMenu} />
        </nav>
      </div>

      {/* Footer Actions */}
      <form action={Logout} onSubmit={startNavigation}>
        <Button variant="outline" className="w-full gap-2 text-muted-foreground hover:text-destructive hover:border-destructive/50 hover:bg-destructive/5">
          <LogOut className="size-4" />
          Sign Out
        </Button>
      </form>
    </>
  );

  return (
    <div className="print-shell font-sans bg-background text-foreground overflow-hidden h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="print:hidden hidden md:flex w-72 flex-col justify-between border-r border-border bg-card p-6 z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="print:hidden fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
            onClick={closeMobileMenu}
          />
          {/* Sidebar Panel */}
          <aside className="absolute top-0 left-0 h-full w-72 flex flex-col justify-between bg-card border-r border-border p-6 shadow-2xl animate-in slide-in-from-left duration-300">
            {/* Close Button */}
            <div className="flex justify-end mb-2">
              <button
                onClick={closeMobileMenu}
                className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* The Dynamic Content Area */}
      <main className="print-main flex-1 flex flex-col h-full overflow-hidden relative">
        <header className="print:hidden flex items-center justify-between border-b border-border bg-card px-6 py-4 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
              aria-label="Open menu"
            >
              <Menu className="size-6" />
            </button>
            <h2 className="text-xl font-bold text-foreground tracking-tight">
              Admin Console
            </h2>
          </div>
          <div className="flex items-center gap-4">
            {user && (
              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-bold text-foreground">{user.name}</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                  <p className="text-[11px] text-muted-foreground font-semibold">{user.collegeName}</p>
                </div>
                <ProfileAvatar
                  name={user.name}
                  src={user.profileImageUrl}
                  className="size-9 bg-primary text-primary-foreground"
                />
              </div>
            )}
          </div>
        </header>

        <div className="print-scroll flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-[1400px] mx-auto space-y-6">
            {user?.isSuspended ? (
              <div className="print:hidden flex flex-col gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-5 py-4 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold">
                    Workspace {user.subscriptionStatus || "SUSPENDED"}
                  </p>
                  <p className="text-xs opacity-90">
                    Mentor and student access is currently paused. Contact Mentora support or clear pending billing to reactivate your workspace.
                  </p>
                </div>
                <Link href="/admin/subscription">
                  <Button size="sm" variant="destructive">
                    View Plan &amp; Billing
                  </Button>
                </Link>
              </div>
            ) : null}
            {children}
          </div>
        </div>
      </main>
      {features.aiAdminChat && (
        <div className="print:hidden">
          <AdminAiChat collegeName={user?.collegeName} />
        </div>
      )}
    </div>
  );
}

export default function AdminLayoutClient({
  children,
  user,
  entitlements,
}: {
  children: React.ReactNode;
  user: any;
  entitlements: CollegeEntitlements;
}) {
  return (
    <PlanEntitlementsProvider entitlements={entitlements}>
      <AdminLayoutContent user={user} entitlements={entitlements}>
        {children}
      </AdminLayoutContent>
    </PlanEntitlementsProvider>
  );
}

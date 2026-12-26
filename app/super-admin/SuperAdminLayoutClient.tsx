"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  MessageSquareText,
  ShoppingBag,
  IndianRupee,
  FileText,
  History,
  Mail,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useNavProgress } from "@/app/components/NavigationProgress";
import { Logout } from "@/app/actions/logout";
import { Button } from "@/app/components/ui/button";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";

interface SuperAdminUser {
  name: string;
  email: string;
  profileImageUrl?: string | null;
}

const NavItem = ({
  icon: Icon,
  label,
  href,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  href: string;
  onClick?: () => void;
}) => {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link href={href} prefetch={true} onClick={onClick} className="block w-full">
      <Button
        variant={isActive ? "default" : "ghost"}
        className={`w-full justify-start gap-3 h-10 ${
          isActive ? "" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Icon className="size-[18px]" />
        <span>{label}</span>
      </Button>
    </Link>
  );
};

export function SuperAdminLayoutClient({
  children,
  user,
}: {
  children: React.ReactNode;
  user: SuperAdminUser;
}) {
  const { startNavigation } = useNavProgress();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeMobileMenu = () => setMobileMenuOpen(false);

  const sidebarContent = (
    <>
      <div className="flex flex-col gap-8 flex-1 overflow-y-auto no-scrollbar">
        <div className="flex items-center px-2">
          <img
            src="/Mentora.webp"
            alt="Mentora"
            className="h-10 w-auto object-contain object-left"
          />
        </div>

        <nav className="flex flex-col gap-1">
          <NavItem
            icon={LayoutDashboard}
            label="Dashboard"
            href="/super-admin/dashboard"
            onClick={closeMobileMenu}
          />

          <p className="px-3 mt-6 mb-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Platform Management
          </p>
          <NavItem
            icon={Building2}
            label="College Management"
            href="/super-admin/colleges"
            onClick={closeMobileMenu}
          />
          <NavItem
            icon={MessageSquareText}
            label="Demo Inquiries"
            href="/super-admin/demo-inquiries"
            onClick={closeMobileMenu}
          />

          <p className="px-3 mt-6 mb-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Billing
          </p>
          <NavItem
            icon={CreditCard}
            label="Subscriptions & Plans"
            href="/super-admin/subscriptions"
            onClick={closeMobileMenu}
          />
          <NavItem
            icon={ShoppingBag}
            label="Orders"
            href="/super-admin/orders"
            onClick={closeMobileMenu}
          />
          <NavItem
            icon={IndianRupee}
            label="Payments"
            href="/super-admin/payments"
            onClick={closeMobileMenu}
          />
          <NavItem
            icon={FileText}
            label="Invoices"
            href="/super-admin/invoices"
            onClick={closeMobileMenu}
          />

          <p className="px-3 mt-6 mb-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Communication
          </p>
          <NavItem
            icon={Mail}
            label="Email Center"
            href="/super-admin/emails"
            onClick={closeMobileMenu}
          />
          <NavItem
            icon={History}
            label="Email History"
            href="/super-admin/email-history"
            onClick={closeMobileMenu}
          />
        </nav>
      </div>

      <form action={Logout} onSubmit={startNavigation}>
        <Button
          variant="outline"
          className="w-full gap-2 text-muted-foreground hover:text-destructive hover:border-destructive/50 hover:bg-destructive/5"
        >
          <LogOut className="size-4" />
          Sign Out
        </Button>
      </form>
    </>
  );

  return (
    <div className="print-shell font-sans bg-background text-foreground overflow-hidden h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="print:hidden hidden md:flex w-72 shrink-0 flex-col justify-between border-r border-border bg-card p-6 z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="print:hidden fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
            onClick={closeMobileMenu}
          />
          <aside className="absolute top-0 left-0 h-full w-72 flex flex-col justify-between bg-card border-r border-border p-6 shadow-2xl animate-in slide-in-from-left duration-300">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label="Close menu"
                className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <main className="print-main flex-1 flex flex-col h-full overflow-hidden relative min-w-0">
        <header className="print:hidden flex items-center justify-between border-b border-border bg-card px-6 py-4 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
              aria-label="Open menu"
            >
              <Menu className="size-6" />
            </button>
            <h2 className="text-xl font-bold text-foreground tracking-tight">
              Super Admin Console
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-foreground">{user.name}</p>
                <p className="text-xs text-muted-foreground">{user.email}</p>
                <p className="text-[11px] text-muted-foreground font-semibold">
                  Super Admin
                </p>
              </div>
              <ProfileAvatar
                name={user.name}
                src={user.profileImageUrl}
                className="size-9 bg-primary text-primary-foreground"
              />
            </div>
          </div>
        </header>

        <div className="print-scroll flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-[1400px] mx-auto">{children}</div>
        </div>
      </main>
    </div>
  );
}

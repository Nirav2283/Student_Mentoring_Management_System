"use client";

import React from "react";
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
  Mail,
} from "lucide-react";
import { Button } from "@/app/components/ui/button";

const NAV_ITEMS = [
  { href: "/super-admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/super-admin/colleges", label: "College Management", icon: Building2 },
  { href: "/super-admin/demo-inquiries", label: "Demo Inquiries", icon: MessageSquareText },
  { href: "/super-admin/subscriptions", label: "Subscriptions & Plans", icon: CreditCard },
  { href: "/super-admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/super-admin/payments", label: "Payments", icon: IndianRupee },
  { href: "/super-admin/invoices", label: "Invoices", icon: FileText },
  { href: "/super-admin/activation-email", label: "Activation Email", icon: Mail },
];

export function SuperAdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} className="block w-full">
            <Button
              variant={isActive ? "default" : "ghost"}
              className={`w-full justify-start gap-3 h-10 ${
                isActive ? "" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-[18px]" />
              <span>{item.label}</span>
            </Button>
          </Link>
        );
      })}
    </nav>
  );
}

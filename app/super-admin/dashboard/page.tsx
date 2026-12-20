import React from "react";
import { redirect } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Clock,
  AlertCircle,
  GraduationCap,
  Users,
} from "lucide-react";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { ActivityStatusIds } from "@/app/lib/schemaCodes";
import { Card, CardContent } from "@/app/components/ui/card";

export const dynamic = "force-dynamic";

export default async function SuperAdminDashboardPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  const now = new Date();

  const [
    totalColleges,
    activeColleges,
    trialColleges,
    expiredColleges,
    totalStudents,
    totalMentors,
  ] = await Promise.all([
    prisma.colleges.count(),
    prisma.colleges.count({
      where: { ActivityStatusID: ActivityStatusIds.ACTIVE },
    }),
    prisma.colleges.count({
      where: {
        SubscriptionStatus: "TRIAL",
        OR: [{ SubscriptionEndsAt: null }, { SubscriptionEndsAt: { gt: now } }],
      },
    }),
    prisma.colleges.count({
      where: {
        OR: [
          { SubscriptionStatus: "EXPIRED" },
          { SubscriptionEndsAt: { lte: now } },
        ],
      },
    }),
    prisma.students.count(),
    prisma.mentors.count(),
  ]);

  const tiles = [
    {
      label: "Total Registered Colleges",
      value: totalColleges,
      icon: Building2,
      iconClass: "bg-muted text-foreground",
    },
    {
      label: "Active Colleges",
      value: activeColleges,
      icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Trial Colleges",
      value: trialColleges,
      icon: Clock,
      iconClass: "bg-amber-50 text-amber-600",
    },
    {
      label: "Expired Subscription Colleges",
      value: expiredColleges,
      icon: AlertCircle,
      iconClass: "bg-red-50 text-red-600",
    },
    {
      label: "Total Students",
      value: totalStudents,
      icon: GraduationCap,
      iconClass: "bg-sky-50 text-sky-600",
    },
    {
      label: "Total Mentors",
      value: totalMentors,
      icon: Users,
      iconClass: "bg-primary/15 text-foreground",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          Platform Overview
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Live counts across all registered colleges on Mentora.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Card key={tile.label} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6 flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {tile.label}
                  </p>
                  <p className="text-4xl font-black text-foreground">
                    {tile.value.toLocaleString()}
                  </p>
                </div>
                <div
                  className={`size-11 rounded-xl flex items-center justify-center shrink-0 ${tile.iconClass}`}
                >
                  <Icon className="size-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

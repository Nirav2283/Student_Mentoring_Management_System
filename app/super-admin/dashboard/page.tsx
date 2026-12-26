import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Clock,
  AlertCircle,
  GraduationCap,
  Users,
  MessageSquareText,
} from "lucide-react";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { syncExpiredSubscriptions } from "@/app/lib/billingServer";
import { ActivityStatusIds } from "@/app/lib/schemaCodes";
import { Card, CardContent } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";

export const dynamic = "force-dynamic";

const StatCard = ({
  icon: Icon,
  label,
  value,
  badge,
  badgeVariant = "secondary",
  subtext,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  badge: string;
  badgeVariant?: "default" | "secondary" | "outline" | "success" | "warning";
  subtext: string;
}) => (
  <Card className="hover:shadow-md transition-all">
    <CardContent className="p-6">
      <div className="flex justify-between items-start mb-4">
        <div className="p-3 rounded-xl bg-muted">
          <Icon className="size-6 text-foreground" />
        </div>
        <Badge variant={badgeVariant}>{badge}</Badge>
      </div>
      <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wider">
        {label}
      </h3>
      <div className="flex items-baseline gap-2 mt-1">
        <p className="text-3xl font-bold text-foreground">
          {value.toLocaleString()}
        </p>
        <span className="text-xs text-muted-foreground font-medium">
          {subtext}
        </span>
      </div>
    </CardContent>
  </Card>
);

export default async function SuperAdminDashboardPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  const now = new Date();
  await syncExpiredSubscriptions();

  const [
    totalColleges,
    activeColleges,
    trialColleges,
    expiredColleges,
    totalStudents,
    totalMentors,
    newDemoInquiries,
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
          { SubscriptionStatus: { in: ["EXPIRED", "CANCELLED", "SUSPENDED"] } },
          { ActivityStatusID: ActivityStatusIds.INACTIVE },
          { SubscriptionEndsAt: { lte: now } },
          {
            AND: [
              { SubscriptionStatus: { not: "TRIAL" } },
              {
                SubscriptionTerms: {
                  none: {
                    Status: "ACTIVE",
                    EndsAt: { gt: now },
                  },
                },
              },
            ],
          },
        ],
      },
    }),
    prisma.students.count(),
    prisma.mentors.count(),
    prisma.demoInquiries.count({ where: { Status: "NEW" } }),
  ]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-foreground">
            Platform Overview
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live counts across all registered colleges on Mentora.
          </p>
        </div>

        <Link
          href="/super-admin/demo-inquiries"
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-bold text-foreground hover:bg-muted transition-colors w-fit"
        >
          <MessageSquareText className="size-4 text-primary" />
          Demo Inquiries
          {newDemoInquiries > 0 && (
            <Badge variant="warning" className="ml-1">
              {newDemoInquiries} New
            </Badge>
          )}
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <StatCard
          icon={Building2}
          label="Total Colleges"
          value={totalColleges}
          badge="Platform"
          subtext="registered"
        />
        <StatCard
          icon={CheckCircle2}
          label="Active Colleges"
          value={activeColleges}
          badge="Active"
          badgeVariant="success"
          subtext="enabled"
        />
        <StatCard
          icon={Clock}
          label="Trial Colleges"
          value={trialColleges}
          badge="Trial"
          badgeVariant="warning"
          subtext="in trial"
        />
        <StatCard
          icon={AlertCircle}
          label="Expired Subscriptions"
          value={expiredColleges}
          badge="Attention"
          badgeVariant="warning"
          subtext="expired"
        />
        <StatCard
          icon={GraduationCap}
          label="Total Students"
          value={totalStudents}
          badge="Verified"
          badgeVariant="success"
          subtext="across campus"
        />
        <StatCard
          icon={Users}
          label="Total Mentors"
          value={totalMentors}
          badge="Faculty"
          badgeVariant="secondary"
          subtext="onboarded"
        />
      </div>
    </div>
  );
}

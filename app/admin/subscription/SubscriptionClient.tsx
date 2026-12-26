"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Search,
  Shield,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import { trackedFetch } from "@/app/lib/trackedFetch";
import {
  getIncludedFeatureLabels,
  type PlanSnapshotData,
} from "@/app/lib/billingSchema";

interface AdminSubscriptionPayload {
  college: {
    CollegeSID: string;
    CollegeName: string;
    SubscriptionStatus: string;
    SubscriptionEndsAt: string | null;
  } | null;
  activeTerm: {
    TermSID: string;
    PlanCode: string;
    Status: string;
    StartsAt: string;
    EndsAt: string;
    Snapshot: PlanSnapshotData;
  } | null;
  usage: {
    institutes: number;
    departments: number;
    students: number;
    mentors: number;
  };
  history: Array<{
    OrderSID: string;
    InvoiceNumber: string;
    AmountDueMinor: number;
    Status: string;
    CreatedAt: string;
    PlanSnapshot: PlanSnapshotData & { issueDate?: string; dueDate?: string };
    ManualPayments: Array<{
      PaymentSID: string;
      Method: string;
      Reference: string | null;
      ReceiptNumber: string | null;
      Status: string;
    }>;
  }>;
}

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function SubscriptionClient() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AdminSubscriptionPayload | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await trackedFetch("/api/admin/subscription");
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error || "Failed to load subscription details");
          return;
        }
        setData(json);
      } catch {
        toast.error("Failed to load subscription details");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin" />
        Loading your plan & billing details...
      </div>
    );
  }

  const snap = data?.activeTerm?.Snapshot;
  const features = snap ? getIncludedFeatureLabels(snap) : { mentora: [], ai: [] };
  const includedModules = [...features.mentora, ...features.ai].filter(
    (f) => f.included
  );

  const historyRows = (data?.history || []).filter((h) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      h.InvoiceNumber.toLowerCase().includes(q) ||
      (h.PlanSnapshot?.planName || "").toLowerCase().includes(q) ||
      h.ManualPayments.some((p) =>
        (p.Reference || "").toLowerCase().includes(q)
      )
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Plan & Billing
        </h1>
        <p className="text-sm text-muted-foreground">
          View your active Mentora subscription, included modules, capacity usage, and billing history.
        </p>
      </div>

      {/* Active Plan Card (matches screenshot 3) */}
      <Card>
        <CardContent className="p-6 space-y-6">
          <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-primary">
                <Shield className="size-6" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold text-foreground">
                    {snap?.planName
                      ? `Active plan: ${snap.planName}`
                      : "No Active Plan"}
                  </h2>
                  <Badge
                    variant={
                      data?.activeTerm
                        ? "success"
                        : ["SUSPENDED", "CANCELLED"].includes(
                          (data?.college?.SubscriptionStatus || "").toUpperCase()
                        )
                          ? "destructive"
                          : "warning"
                    }
                  >
                    {data?.activeTerm
                      ? "ACTIVE"
                      : ["SUSPENDED", "CANCELLED", "EXPIRED", "TRIAL"].includes(
                        (data?.college?.SubscriptionStatus || "").toUpperCase()
                      )
                        ? data?.college?.SubscriptionStatus?.toUpperCase()
                        : "NO PLAN"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {snap
                    ? `Your subscription is active & billing ${snap.billingCycle} · Valid until ${formatDate(data?.activeTerm?.EndsAt)}`
                    : "No active paid subscription term found. Contact Mentora support to activate a plan."}
                </p>
              </div>
            </div>

            <Link href="/#pricing">
              <Button className="gap-2">
                {snap ? "Upgrade plan" : "View plans"}
                <ExternalLink className="size-4" />
              </Button>
            </Link>
          </div>

          {includedModules.length > 0 ? (
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Included Modules ({includedModules.length})
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {includedModules.map((mod) => (
                  <div
                    key={mod.key}
                    className="flex items-center gap-2.5 text-sm text-foreground"
                  >
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                    <span>{mod.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Active Subscription Billing & Capacity Details (matches screenshot 4, without addons) */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Active Subscription Billing & Capacity Details
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            A detailed view of your current plan limits and institutional usage.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Resource</TableHead>
                <TableHead>Current Usage</TableHead>
                <TableHead>Plan Limit</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[
                {
                  name: "Institutes",
                  sub: "Campuses / Institutes configured",
                  used: data?.usage.institutes ?? 0,
                  limit: snap ? snap.limits.maxInstitutes : null,
                },
                {
                  name: "Departments",
                  sub: "Academic departments",
                  used: data?.usage.departments ?? 0,
                  limit: snap ? snap.limits.maxDepartments : null,
                },
                {
                  name: "Students",
                  sub: "Active enrolled students",
                  used: data?.usage.students ?? 0,
                  limit: snap ? snap.limits.maxStudents : null,
                },
                {
                  name: "Mentors",
                  sub: "Faculty mentors",
                  used: data?.usage.mentors ?? 0,
                  limit: snap ? snap.limits.maxMentors : null,
                },
              ].map((row) => {
                const noPlan = row.limit === null;
                const unlimited = row.limit === -1;
                const nearLimit = !noPlan && !unlimited && row.used >= (row.limit ?? 0);
                return (
                  <TableRow key={row.name}>
                    <TableCell>
                      <div className="font-medium text-sm">{row.name}</div>
                      <div className="text-xs text-muted-foreground">{row.sub}</div>
                    </TableCell>
                    <TableCell className="text-sm font-medium">{row.used}</TableCell>
                    <TableCell className="text-sm">
                      {noPlan ? "—" : unlimited ? "Unlimited" : row.limit}
                    </TableCell>
                    <TableCell className="text-right">
                      {noPlan ? (
                        <Badge variant="secondary">No Plan</Badge>
                      ) : (
                        <Badge variant={nearLimit ? "warning" : "success"}>
                          {nearLimit ? "At Limit" : "Healthy"}
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {snap ? (
                <TableRow className="bg-muted/20 font-semibold">
                  <TableCell colSpan={3}>
                    Plan Package ({snap.planName} · {snap.billingCycle})
                  </TableCell>
                  <TableCell className="text-right text-base">
                    ₹{snap.negotiatedPriceInr.toLocaleString("en-IN")}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Billing & Invoice History (matches screenshot 5) */}
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">History</CardTitle>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search invoice or transaction..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>No.</TableHead>
                <TableHead>Bill Generate Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Transaction ID</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historyRows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    No matching records found
                  </TableCell>
                </TableRow>
              ) : (
                historyRows.map((h, idx) => {
                  const verifiedPay = h.ManualPayments.find(
                    (p) => p.Status === "VERIFIED"
                  );
                  return (
                    <TableRow key={h.OrderSID}>
                      <TableCell className="text-xs font-medium">{idx + 1}</TableCell>
                      <TableCell className="text-xs">
                        {formatDate(h.PlanSnapshot?.issueDate || h.CreatedAt)}
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatDate(h.PlanSnapshot?.dueDate || h.CreatedAt)}
                      </TableCell>
                      <TableCell className="text-sm font-medium">
                        {h.PlanSnapshot?.planName || "Plan"} ({h.InvoiceNumber})
                      </TableCell>
                      <TableCell className="text-xs">
                        {h.PlanSnapshot?.billingCycle || "Yearly"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {verifiedPay?.Reference || verifiedPay?.ReceiptNumber || "—"}
                      </TableCell>
                      <TableCell className="font-semibold text-sm">
                        ₹{Math.round(h.AmountDueMinor / 100).toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            h.Status === "PAID"
                              ? "success"
                              : h.Status === "PARTIAL"
                                ? "warning"
                                : "secondary"
                          }
                        >
                          {h.Status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

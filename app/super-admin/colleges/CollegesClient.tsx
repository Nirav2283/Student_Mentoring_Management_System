"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Ban,
  Building2,
  CheckCircle2,
  GraduationCap,
  Loader2,
  PauseCircle,
  Search,
  Users,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Textarea } from "@/app/components/ui/textarea";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/app/components/ui/table";
import { EmptyState } from "@/app/components/EmptyState";
import { PaginationBar } from "@/app/components/PaginationBar";
import { SuperAdminModal } from "@/app/super-admin/components/SuperAdminModal";
import { trackedFetch } from "@/app/lib/trackedFetch";

export interface CollegeRow {
  CollegeSID: string;
  CollegeName: string;
  CollegeCode: string;
  IsActive: boolean;
  SubscriptionStatus: string;
  studentCount: number;
  mentorCount: number;
}

type StatusAction = "SUSPEND" | "CANCEL" | "REACTIVATE";

function getBadgeProps(college: CollegeRow): {
  label: string;
  variant: "success" | "warning" | "destructive" | "secondary";
} {
  const st = (college.SubscriptionStatus || "").toUpperCase();
  if (st === "CANCELLED") return { label: "Cancelled", variant: "destructive" };
  if (st === "SUSPENDED") return { label: "Suspended", variant: "destructive" };
  if (st === "EXPIRED") return { label: "Expired", variant: "warning" };
  if (!college.IsActive) return { label: "Inactive", variant: "warning" };
  if (st === "TRIAL") return { label: "Trial", variant: "secondary" };
  return { label: "Active", variant: "success" };
}

export function CollegesClient({
  initialColleges,
}: {
  initialColleges: CollegeRow[];
}) {
  const router = useRouter();
  const [colleges, setColleges] = useState<CollegeRow[]>(initialColleges);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [pendingAction, setPendingAction] = useState<{
    college: CollegeRow;
    action: StatusAction;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return colleges;
    return colleges.filter(
      (c) =>
        c.CollegeName.toLowerCase().includes(q) ||
        c.CollegeCode.toLowerCase().includes(q) ||
        c.SubscriptionStatus.toLowerCase().includes(q)
    );
  }, [colleges, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  const openActionModal = (college: CollegeRow, action: StatusAction) => {
    setPendingAction({ college, action });
    setReason(
      action === "SUSPEND"
        ? "Pending subscription payment."
        : action === "CANCEL"
          ? "Subscription cancelled upon university request."
          : "Payment received / reactivated by Super Admin."
    );
    setSendEmail(true);
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;
    setSubmitting(true);
    try {
      const res = await trackedFetch(
        `/api/super-admin/colleges/${pendingAction.college.CollegeSID}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: pendingAction.action,
            reason: reason.trim() || undefined,
            sendEmail,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to update college status");
        return;
      }
      setColleges((prev) =>
        prev.map((c) =>
          c.CollegeSID === pendingAction.college.CollegeSID ? data.college : c
        )
      );
      toast.success(data.message || "College status updated");
      setPendingAction(null);
      router.refresh();
    } catch {
      toast.error("Failed to update college status. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          College Management
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          View all registered colleges, suspend for non-payment, cancel subscriptions, or reactivate access.
        </p>
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="p-4 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              className="pl-10 pr-9"
              placeholder="Search by college name, code, or plan status..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Colleges Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Building2 className="size-8" />}
            title={
              searchQuery ? "No matching colleges found" : "No colleges registered yet"
            }
            description={
              searchQuery
                ? `No colleges matched "${searchQuery}".`
                : "Registered colleges will appear here automatically."
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Code</TableHead>
                  <TableHead>College</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Mentors</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((college) => {
                  const badge = getBadgeProps(college);
                  const isBlocked =
                    !college.IsActive ||
                    ["SUSPENDED", "CANCELLED", "EXPIRED"].includes(
                      (college.SubscriptionStatus || "").toUpperCase()
                    );

                  return (
                    <TableRow key={college.CollegeSID} className="group">
                      <TableCell>
                        <Badge variant="outline" className="font-bold">
                          {college.CollegeCode}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-bold text-foreground">
                          {college.CollegeName}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
                          <GraduationCap className="size-4 text-muted-foreground" />
                          {college.studentCount.toLocaleString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
                          <Users className="size-4 text-muted-foreground" />
                          {college.mentorCount.toLocaleString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {isBlocked ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => openActionModal(college, "REACTIVATE")}
                              title="Reactivate College"
                              aria-label={`Reactivate ${college.CollegeName}`}
                              className="size-8 text-emerald-700 hover:text-emerald-800"
                            >
                              <CheckCircle2 className="size-4" />
                            </Button>
                          ) : (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => openActionModal(college, "SUSPEND")}
                                title="Suspend (Non-Payment)"
                                aria-label={`Suspend ${college.CollegeName}`}
                                className="size-8 text-amber-600 hover:text-amber-700"
                              >
                                <PauseCircle className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => openActionModal(college, "CANCEL")}
                                title="Cancel Subscription"
                                aria-label={`Cancel subscription for ${college.CollegeName}`}
                                className="size-8 text-muted-foreground hover:text-destructive"
                              >
                                <Ban className="size-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <div className="p-4 border-t border-border">
              <PaginationBar
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={filtered.length}
                itemLabel="colleges"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </div>
          </>
        )}
      </Card>

      {/* Suspend / Cancel / Reactivate Modal */}
      <SuperAdminModal
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        busy={submitting}
        maxWidthClass="max-w-lg"
        title={
          pendingAction?.action === "SUSPEND"
            ? "Suspend College Workspace"
            : pendingAction?.action === "CANCEL"
              ? "Cancel College Subscription"
              : "Reactivate College Workspace"
        }
        description={pendingAction?.college.CollegeName}
        onSubmit={handleConfirmAction}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setPendingAction(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              variant={
                pendingAction?.action === "REACTIVATE" ? "default" : "destructive"
              }
              className="gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Updating...
                </>
              ) : pendingAction?.action === "SUSPEND" ? (
                "Suspend College"
              ) : pendingAction?.action === "CANCEL" ? (
                "Cancel Plan"
              ) : (
                "Reactivate College"
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground leading-relaxed">
            {pendingAction?.action === "SUSPEND"
              ? "Mentors and students will be blocked from accessing the portal until reactivated. The College Admin can still view Plan & Billing. All data stays intact."
              : pendingAction?.action === "CANCEL"
                ? "The active subscription term will be closed immediately and mentor/student access paused. Data is retained safely for 90 days before cleanup eligibility."
                : "Mentors, students, and admins will immediately regain normal access to their workspace."}
          </p>

          <div className="space-y-1.5">
            <Label>Reason (logged in audit history)</Label>
            <Textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason..."
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/70 bg-muted/20 p-3 text-xs font-medium">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="size-4 accent-primary"
            />
            <span>Send email notification to the college&apos;s official email</span>
          </label>
        </div>
      </SuperAdminModal>
    </div>
  );
}

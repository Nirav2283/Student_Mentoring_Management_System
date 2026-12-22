"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CreditCard,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Card } from "@/app/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/app/components/ui/alert-dialog";
import { EmptyState } from "@/app/components/EmptyState";
import {
  AI_FEATURE_OPTIONS,
  MENTORA_FEATURE_OPTIONS,
  formatNumericRupee,
  formatPlanLimit,
  getYearlyPricing,
  normalizeBillingPeriod,
  type PlanInput,
  type SubscriptionPlanDTO,
} from "@/app/lib/planSchema";
import { PlanFormFields } from "./PlanFormFields";

function planToInput(plan: SubscriptionPlanDTO): PlanInput {
  return {
    name: plan.Name,
    bestFor: plan.BestFor,
    priceLabel: plan.PriceLabel.replace(/[^0-9]/g, ""),
    yearlyPrice: plan.YearlyPrice
      ? plan.YearlyPrice.replace(/[^0-9]/g, "")
      : "",
    originalPrice: plan.OriginalPrice
      ? plan.OriginalPrice.replace(/[^0-9]/g, "")
      : "",
    billingPeriod: normalizeBillingPeriod(plan.BillingPeriod),
    displayOrder: plan.DisplayOrder,
    ctaType: plan.CtaType,
    isPopular: plan.IsPopular,
    isPublished: plan.IsPublished,
    maxInstitutes: plan.MaxInstitutes,
    maxDepartments: plan.MaxDepartments,
    maxStudents: plan.MaxStudents,
    maxMentors: plan.MaxMentors,
    aiVoiceCheckIn: plan.AiVoiceCheckIn,
    aiFeedbackPolish: plan.AiFeedbackPolish,
    aiWhatsappUpdates: plan.AiWhatsappUpdates,
    aiAdminChat: plan.AiAdminChat,
    featCoreMentoring: plan.FeatCoreMentoring,
    featCsvImport: plan.FeatCsvImport,
    featMentorMapping: plan.FeatMentorMapping,
    featAttendance: plan.FeatAttendance,
    featEmailReminders: plan.FeatEmailReminders,
    featPrintRecords: plan.FeatPrintRecords,
    featReportsAnalytics: plan.FeatReportsAnalytics,
    trialFeatures: plan.TrialFeatures ?? "",
  };
}

export function PlansClient({
  initialPlans,
}: {
  initialPlans: SubscriptionPlanDTO[];
}) {
  const router = useRouter();
  const [plans, setPlans] = useState<SubscriptionPlanDTO[]>(initialPlans);

  const [viewingPlan, setViewingPlan] = useState<SubscriptionPlanDTO | null>(null);

  const [editingPlan, setEditingPlan] = useState<SubscriptionPlanDTO | null>(null);
  const [editForm, setEditForm] = useState<PlanInput | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingPlan, setDeletingPlan] = useState<SubscriptionPlanDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openEditDialog = (plan: SubscriptionPlanDTO) => {
    setEditingPlan(plan);
    setEditForm(planToInput(plan));
  };

  const handleSaveEdit = async () => {
    if (!editingPlan || !editForm) return;
    if (!editForm.name.trim() || !editForm.bestFor.trim() || !editForm.priceLabel.trim()) {
      toast.error("Plan Name, Best For, and Price Label are required.");
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/super-admin/plans/${editingPlan.PlanSID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to update plan.");
        return;
      }

      const updated: SubscriptionPlanDTO = {
        ...json.plan,
        CreatedAt: String(json.plan.CreatedAt),
        UpdatedAt: String(json.plan.UpdatedAt),
      };

      setPlans((prev) =>
        prev
          .map((p) => (p.PlanSID === updated.PlanSID ? updated : p))
          .sort((a, b) => a.DisplayOrder - b.DisplayOrder)
      );
      toast.success(`Updated plan "${updated.Name}".`);
      setEditingPlan(null);
      setEditForm(null);
      router.refresh();
    } catch {
      toast.error("Network error while updating plan.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPlan) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/super-admin/plans/${deletingPlan.PlanSID}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete plan.");
        return;
      }

      setPlans((prev) => prev.filter((p) => p.PlanSID !== deletingPlan.PlanSID));
      toast.success(`Deleted plan "${deletingPlan.Name}".`);
      setDeletingPlan(null);
      router.refresh();
    } catch {
      toast.error("Network error while deleting plan.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Subscriptions & Plans
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage landing page pricing tiers, resource limits, AI add-ons, and CTA buttons.
          </p>
        </div>
        <Button asChild className="gap-2">
          <Link href="/super-admin/subscriptions/create">
            <Plus className="size-4" />
            Add Plan
          </Link>
        </Button>
      </div>

      <Card>
        {plans.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="size-6" />}
            title="No subscription plans yet"
            description="Create your first subscription tier to publish pricing and plan comparisons on the landing page."
            action={
              <Button asChild className="gap-2">
                <Link href="/super-admin/subscriptions/create">
                  <Plus className="size-4" />
                  Create First Plan
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            {/* Mobile Plan Cards */}
            <div className="divide-y divide-border/60 md:hidden">
                {plans.map((plan) => (
                  <div key={plan.PlanSID} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            #{plan.DisplayOrder}
                          </span>
                          <span className="font-semibold text-foreground">
                            {plan.Name}
                          </span>
                          {plan.IsPopular && (
                            <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30 hover:bg-amber-500/15">
                              Most Popular
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {plan.BestFor}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          plan.IsPublished
                            ? "shrink-0 border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                            : "shrink-0 border-border bg-muted text-muted-foreground"
                        }
                      >
                        {plan.IsPublished ? "Published" : "Draft"}
                      </Badge>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2">
                      {(() => {
                        const yp = getYearlyPricing(
                          plan.PriceLabel,
                          plan.YearlyPrice,
                          plan.OriginalPrice
                        );
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-baseline gap-1">
                              <span className="text-base font-bold text-foreground">
                                {formatNumericRupee(plan.PriceLabel)}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                /month
                              </span>
                            </div>
                            <div className="flex flex-wrap items-baseline gap-1 text-xs">
                              {yp.crossedAmount > 0 && (
                                <span className="text-muted-foreground line-through">
                                  ₹{yp.crossedAmount.toLocaleString("en-IN")}
                                </span>
                              )}
                              <span className="font-semibold text-foreground">
                                ₹{yp.yearlyAmount.toLocaleString("en-IN")}
                              </span>
                              <span className="text-muted-foreground">/year</span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setViewingPlan(plan)}
                        className="h-9 flex-1 gap-1.5"
                      >
                        <Eye className="size-3.5" />
                        View
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(plan)}
                        className="h-9 flex-1 gap-1.5"
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDeletingPlan(plan)}
                        className="h-9 flex-1 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                      >
                        <Trash2 className="size-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Admin Table */}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>Plan</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {plans.map((plan) => (
                      <TableRow key={plan.PlanSID} className="group">
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-foreground">
                              {plan.Name}
                            </span>
                            {plan.IsPopular && (
                              <Badge variant="warning">Most Popular</Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground max-w-md truncate">
                            {plan.BestFor}
                          </div>
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const yp = getYearlyPricing(
                              plan.PriceLabel,
                              plan.YearlyPrice,
                              plan.OriginalPrice
                            );
                            return (
                              <div className="space-y-0.5">
                                <div className="font-semibold text-sm text-foreground">
                                  {formatNumericRupee(plan.PriceLabel)}
                                  <span className="text-xs font-normal text-muted-foreground">
                                    /month
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-baseline gap-1 text-xs">
                                  {yp.crossedAmount > 0 && (
                                    <span className="text-muted-foreground line-through">
                                      ₹{yp.crossedAmount.toLocaleString("en-IN")}
                                    </span>
                                  )}
                                  <span className="font-semibold text-foreground">
                                    ₹{yp.yearlyAmount.toLocaleString("en-IN")}
                                  </span>
                                  <span className="text-muted-foreground">/year</span>
                                </div>
                              </div>
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={plan.IsPublished ? "success" : "secondary"}
                          >
                            {plan.IsPublished ? "Published" : "Draft"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setViewingPlan(plan)}
                              title="View Plan Details"
                              className="size-8 text-muted-foreground hover:text-foreground"
                            >
                              <Eye className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditDialog(plan)}
                              title="Edit Plan"
                              className="size-8 text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletingPlan(plan)}
                              title="Delete Plan"
                              className="size-8 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
      </Card>

      {/* View Plan Details Modal */}
      <AlertDialog
        open={Boolean(viewingPlan)}
        onOpenChange={(open) => {
          if (!open) setViewingPlan(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl overflow-hidden p-0 sm:w-full">
          <div className="max-h-[88vh] overflow-y-auto p-5 sm:p-8 space-y-4">
          <AlertDialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <AlertDialogTitle>{viewingPlan?.Name}</AlertDialogTitle>
              {viewingPlan?.IsPopular && (
                <Badge variant="warning">Most Popular</Badge>
              )}
              {viewingPlan && (
                <Badge variant={viewingPlan.IsPublished ? "success" : "secondary"}>
                  {viewingPlan.IsPublished ? "Published" : "Draft"}
                </Badge>
              )}
            </div>
            <AlertDialogDescription>{viewingPlan?.BestFor}</AlertDialogDescription>
          </AlertDialogHeader>

          {viewingPlan && (
            <div className="space-y-5 py-2 text-sm">
              {(() => {
                const yp = getYearlyPricing(
                  viewingPlan.PriceLabel,
                  viewingPlan.YearlyPrice,
                  viewingPlan.OriginalPrice
                );
                return (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Monthly
                      </div>
                      <div className="mt-1 font-bold text-foreground">
                        {formatNumericRupee(viewingPlan.PriceLabel)}/month
                      </div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Yearly
                      </div>
                      <div className="mt-1 flex flex-wrap items-baseline gap-1">
                        {yp.crossedAmount > 0 && (
                          <span className="text-xs text-muted-foreground line-through">
                            ₹{yp.crossedAmount.toLocaleString("en-IN")}
                          </span>
                        )}
                        <span className="font-bold text-foreground">
                          ₹{yp.yearlyAmount.toLocaleString("en-IN")}/year
                        </span>
                      </div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Landing Button
                      </div>
                      <div className="mt-1 font-semibold text-foreground">
                        {viewingPlan.CtaType === "TRY_FREE"
                          ? "Try Free"
                          : "Book a Demo"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        Display Order
                      </div>
                      <div className="mt-1 font-mono font-semibold text-foreground">
                        #{viewingPlan.DisplayOrder}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Institutional Capacity Limits
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-border/60 p-2.5">
                    <div className="text-xs text-muted-foreground">Institutes</div>
                    <div className="font-semibold text-foreground">
                      {formatPlanLimit(viewingPlan.MaxInstitutes, "Institute", "Institutes")}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border/60 p-2.5">
                    <div className="text-xs text-muted-foreground">Departments</div>
                    <div className="font-semibold text-foreground">
                      {formatPlanLimit(viewingPlan.MaxDepartments, "Department", "Departments")}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border/60 p-2.5">
                    <div className="text-xs text-muted-foreground">Students</div>
                    <div className="font-semibold text-foreground">
                      {formatPlanLimit(viewingPlan.MaxStudents, "Student", "Students")}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border/60 p-2.5">
                    <div className="text-xs text-muted-foreground">Mentors</div>
                    <div className="font-semibold text-foreground">
                      {formatPlanLimit(viewingPlan.MaxMentors, "Mentor", "Mentors")}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="size-3.5 text-primary" />
                  AI Features
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {AI_FEATURE_OPTIONS.map((feat) => {
                    const enabled = Boolean(viewingPlan[feat.dbKey]);
                    return (
                      <div
                        key={feat.dbKey}
                        className="flex items-center gap-2.5 rounded-lg border border-border/60 px-3 py-2"
                      >
                        {enabled ? (
                          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check className="size-3" />
                          </span>
                        ) : (
                          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
                            <X className="size-3" />
                          </span>
                        )}
                        <span
                          className={
                            enabled
                              ? "font-medium text-foreground"
                              : "text-muted-foreground"
                          }
                        >
                          {feat.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Mentora Platform Features
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {MENTORA_FEATURE_OPTIONS.map((feat) => {
                    const enabled = Boolean(viewingPlan[feat.dbKey]);
                    return (
                      <div
                        key={feat.dbKey}
                        className="flex items-center gap-2.5 rounded-lg border border-border/60 px-3 py-2"
                      >
                        {enabled ? (
                          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check className="size-3" />
                          </span>
                        ) : (
                          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
                            <X className="size-3" />
                          </span>
                        )}
                        <span
                          className={
                            enabled
                              ? "font-medium text-foreground"
                              : "text-muted-foreground"
                          }
                        >
                          {feat.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {viewingPlan.TrialFeatures?.trim() && (
                <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Try-Out Access Features
                  </div>
                  <div className="mt-1 text-sm font-medium text-foreground">
                    {viewingPlan.TrialFeatures}
                  </div>
                </div>
              )}
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            {viewingPlan && (
              <Button
                type="button"
                onClick={() => {
                  const planToEdit = viewingPlan;
                  setViewingPlan(null);
                  openEditDialog(planToEdit);
                }}
                className="gap-1.5"
              >
                <Pencil className="size-3.5" />
                Edit Plan
              </Button>
            )}
          </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Plan Modal */}
      <AlertDialog
        open={Boolean(editingPlan)}
        onOpenChange={(open) => {
          if (!open && !savingEdit) {
            setEditingPlan(null);
            setEditForm(null);
          }
        }}
      >
        <AlertDialogContent className="w-[calc(100%-1.5rem)] max-w-3xl rounded-2xl overflow-hidden p-0 sm:w-full">
          <div className="max-h-[88vh] overflow-y-auto p-5 sm:p-8 space-y-4">
          <AlertDialogHeader>
            <AlertDialogTitle>Edit Plan: {editingPlan?.Name}</AlertDialogTitle>
            <AlertDialogDescription>
              Update pricing, limits, AI capabilities, and landing page visibility.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {editForm && (
            <div className="py-2">
              <PlanFormFields
                value={editForm}
                onChange={setEditForm}
                idPrefix="edit-plan"
              />
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={savingEdit}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              onClick={handleSaveEdit}
              disabled={savingEdit}
              className="gap-2"
            >
              {savingEdit ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Modal */}
      <AlertDialog
        open={Boolean(deletingPlan)}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeletingPlan(null);
          }
        }}
      >
        <AlertDialogContent className="w-[calc(100%-1.5rem)] p-6 sm:w-full sm:p-8">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Subscription Plan</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deletingPlan?.Name}
              </span>
              ? It will be removed immediately from the public landing page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-2"
            >
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Plan"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

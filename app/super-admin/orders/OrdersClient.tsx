"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Eye,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Badge } from "@/app/components/ui/badge";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import { EmptyState } from "@/app/components/EmptyState";
import { PaginationBar } from "@/app/components/PaginationBar";
import { SuperAdminModal } from "@/app/super-admin/components/SuperAdminModal";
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
import { trackedFetch } from "@/app/lib/trackedFetch";
import { getYearlyPricing, type SubscriptionPlanDTO } from "@/app/lib/planSchema";
import type { PlanSnapshotData } from "@/app/lib/billingSchema";

function calcListPriceInr(
  planSid: string,
  cycle: "Monthly" | "Yearly",
  plans: SubscriptionPlanDTO[]
) {
  const plan = plans.find((p) => p.PlanSID === planSid);
  if (!plan) return 0;
  if (cycle === "Monthly") {
    return Number(String(plan.PriceLabel || "0").replace(/,/g, "")) || 0;
  }
  return getYearlyPricing(
    plan.PriceLabel || "0",
    plan.YearlyPrice,
    plan.OriginalPrice
  ).yearlyAmount;
}

interface OrderRow {
  OrderSID: string;
  InvoiceNumber: string;
  BuyerName: string;
  BuyerEmailNormalized: string;
  BuyerInstitution: string;
  BuyerPhone: string | null;
  PlanSnapshot: PlanSnapshotData & { issueDate?: string; dueDate?: string };
  AmountDueMinor: number;
  Status: string;
  TermStartsAt: string | null;
  TermEndsAt: string | null;
  Notes: string | null;
  AppliedAt: string | null;
  CreatedAt: string;
  ManualPayments: Array<{
    PaymentSID: string;
    AmountMinor: number;
    Status: string;
  }>;
  OwnerActivationInvites: Array<{
    InviteSID: string;
    ConsumedAt: string | null;
  }>;
}

function formatInr(minor: number) {
  return `₹${Math.round(minor / 100).toLocaleString("en-IN")}`;
}

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toDateInput(iso?: string | null) {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

function RequiredStar() {
  return (
    <span className="ml-0.5 font-semibold text-red-600" aria-hidden="true">
      *
    </span>
  );
}

export function OrdersClient() {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlanDTO[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "INVOICED" | "PARTIAL" | "PAID">("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // View-only popup modal
  const [viewingOrder, setViewingOrder] = useState<OrderRow | null>(null);

  // Delete confirmation modal
  const [deletingOrder, setDeletingOrder] = useState<OrderRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deletingOrder) return;
    setDeleting(true);
    try {
      const res = await trackedFetch(
        `/api/super-admin/orders/${deletingOrder.OrderSID}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to delete order");
        return;
      }
      toast.success(`Order ${deletingOrder.InvoiceNumber} deleted`);
      setDeletingOrder(null);
      await loadData();
    } catch {
      toast.error("Failed to delete order");
    } finally {
      setDeleting(false);
    }
  };

  // Edit-only popup modal
  const [editingOrder, setEditingOrder] = useState<OrderRow | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    planSid: "",
    billingCycle: "Yearly" as "Monthly" | "Yearly",
    negotiatedAmountInr: "",
    buyerName: "",
    buyerInstitution: "",
    buyerEmail: "",
    buyerPhone: "",
    issueDate: "",
    dueDate: "",
    termStartsAt: "",
    termEndsAt: "",
    notes: "",
    legalBillingName: "",
    billingAddress: "",
    billingState: "",
    billingPinCode: "",
    buyerGstin: "",
    poNumber: "",
    poDate: "",
    quotationNumber: "",
    subscriptionType: "NEW" as "NEW" | "RENEWAL" | "UPGRADE",
    gstEnabled: false,
    gstRatePercent: 18,
    supplyType: "INTRA_STATE" as "INTRA_STATE" | "INTER_STATE",
    tdsAmountInr: "0",
    tdsCertificateRef: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trackedFetch("/api/super-admin/orders");
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load orders");
        return;
      }
      setOrders(data.orders || []);
      setPlans(data.plans || []);
    } catch {
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEditModal = (order: OrderRow) => {
    setEditingOrder(order);
    setEditForm({
      planSid: order.PlanSnapshot?.planSid || "",
      billingCycle:
        order.PlanSnapshot?.billingCycle === "Monthly" ? "Monthly" : "Yearly",
      negotiatedAmountInr: String(Math.round(order.AmountDueMinor / 100)),
      buyerName: order.BuyerName,
      buyerInstitution: order.BuyerInstitution,
      buyerEmail: order.BuyerEmailNormalized,
      buyerPhone: order.BuyerPhone || "",
      issueDate: toDateInput(order.PlanSnapshot?.issueDate || order.CreatedAt),
      dueDate: toDateInput(order.PlanSnapshot?.dueDate || order.CreatedAt),
      termStartsAt: toDateInput(order.TermStartsAt || order.CreatedAt),
      termEndsAt: toDateInput(order.TermEndsAt || order.CreatedAt),
      notes: order.Notes || "",
      legalBillingName: order.PlanSnapshot?.legalBillingName || "",
      billingAddress: order.PlanSnapshot?.billingAddress || "",
      billingState: order.PlanSnapshot?.billingState || "",
      billingPinCode: order.PlanSnapshot?.billingPinCode || "",
      buyerGstin: order.PlanSnapshot?.buyerGstin || "",
      poNumber: order.PlanSnapshot?.poNumber || "",
      poDate: order.PlanSnapshot?.poDate || "",
      quotationNumber: order.PlanSnapshot?.quotationNumber || "",
      subscriptionType: order.PlanSnapshot?.subscriptionType || "NEW",
      gstEnabled: Boolean(order.PlanSnapshot?.gstEnabled),
      gstRatePercent: Number(order.PlanSnapshot?.gstRatePercent ?? 18),
      supplyType: order.PlanSnapshot?.supplyType || "INTRA_STATE",
      tdsAmountInr: String(order.PlanSnapshot?.tdsAmountInr ?? 0),
      tdsCertificateRef: order.PlanSnapshot?.tdsCertificateRef || "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingEdit(true);
    try {
      const res = await trackedFetch(
        `/api/super-admin/orders/${editingOrder.OrderSID}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            planSid: editForm.planSid || undefined,
            billingCycle: editForm.billingCycle,
            negotiatedAmountInr: Number(editForm.negotiatedAmountInr || 0),
            buyerName: editForm.buyerName,
            buyerInstitution: editForm.buyerInstitution,
            buyerEmail: editForm.buyerEmail,
            buyerPhone: editForm.buyerPhone || null,
            issueDate: editForm.issueDate,
            dueDate: editForm.dueDate,
            termStartsAt: editForm.termStartsAt,
            termEndsAt: editForm.termEndsAt,
            notes: editForm.notes || null,
            legalBillingName: editForm.legalBillingName || null,
            billingAddress: editForm.billingAddress || null,
            billingState: editForm.billingState || null,
            billingPinCode: editForm.billingPinCode || null,
            buyerGstin: editForm.buyerGstin || null,
            poNumber: editForm.poNumber || null,
            poDate: editForm.poDate || null,
            quotationNumber: editForm.quotationNumber || null,
            subscriptionType: editForm.subscriptionType,
            gstEnabled: editForm.gstEnabled,
            gstRatePercent: Number(editForm.gstRatePercent || 18),
            supplyType: editForm.supplyType,
            placeOfSupply: editForm.billingState || null,
            tdsAmountInr: Number(editForm.tdsAmountInr || 0),
            tdsCertificateRef: editForm.tdsCertificateRef || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update order");
        return;
      }
      toast.success(`Order ${editingOrder.InvoiceNumber} updated`);
      setEditingOrder(null);
      await loadData();
    } catch {
      toast.error("Failed to update order");
    } finally {
      setSavingEdit(false);
    }
  };

  const stats = useMemo(() => {
    let unpaid = 0;
    let partial = 0;
    let paid = 0;
    for (const o of orders) {
      if (o.Status === "PAID") paid += 1;
      else if (o.Status === "PARTIAL") partial += 1;
      else unpaid += 1;
    }
    return { total: orders.length, unpaid, partial, paid };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.Status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.InvoiceNumber.toLowerCase().includes(q) ||
        o.BuyerInstitution.toLowerCase().includes(q) ||
        o.BuyerName.toLowerCase().includes(q) ||
        o.BuyerEmailNormalized.toLowerCase().includes(q) ||
        (o.PlanSnapshot?.planName || "").toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Orders
          </h1>
          <p className="text-sm text-muted-foreground">
            Create college plan orders with negotiated pricing and subscription dates.
          </p>
        </div>
        <Link href="/super-admin/orders/create">
          <Button className="gap-2">
            <Plus className="size-4" />
            New Order
          </Button>
        </Link>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Total Orders</p>
            <p className="mt-1 text-2xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Unpaid / Invoiced</p>
            <p className="mt-1 text-2xl font-bold text-slate-700">{stats.unpaid}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Partially Paid</p>
            <p className="mt-1 text-2xl font-bold text-amber-600">{stats.partial}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Paid Orders</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">{stats.paid}</p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Status Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search order #, college, email, plan..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["ALL", "INVOICED", "PARTIAL", "PAID"] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? "default" : "outline"}
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
              >
                {st === "ALL" ? "All" : st}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="mr-2 size-5 animate-spin" />
            Loading orders...
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="size-8" />}
          title="No orders yet"
          description="Click 'New Order' or convert a demo inquiry to create a college plan order."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Invoice No.</TableHead>
                <TableHead>College</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((order) => (
                <TableRow key={order.OrderSID} className="group">
                  <TableCell className="font-mono text-xs font-semibold">
                    {order.InvoiceNumber}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-sm text-foreground">
                      {order.BuyerInstitution}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-medium text-foreground">
                      {order.BuyerName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {order.BuyerEmailNormalized}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-medium text-foreground">
                      {order.PlanSnapshot?.planName || "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        order.Status === "PAID"
                          ? "success"
                          : order.Status === "PARTIAL"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {order.Status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setViewingOrder(order)}
                        title="View Order Details"
                        aria-label={`View order ${order.InvoiceNumber}`}
                        className="size-8 text-muted-foreground hover:text-foreground"
                      >
                        <Eye className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(order)}
                        title="Edit Order"
                        aria-label={`Edit order ${order.InvoiceNumber}`}
                        className="size-8 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingOrder(order)}
                        title="Delete Order"
                        aria-label={`Delete order ${order.InvoiceNumber}`}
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

          <div className="p-4 border-t border-border">
            <PaginationBar
              currentPage={currentPage}
              pageSize={pageSize}
              totalItems={filtered.length}
              itemLabel="orders"
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </div>
        </Card>
      )}

      {/* View Order Details Popup (clean rounded corners, inner scroll) */}
      {viewingOrder ? (() => {
        const verifiedMinor = viewingOrder.ManualPayments.filter(
          (p) => p.Status === "VERIFIED"
        ).reduce((s, p) => s + p.AmountMinor, 0);
        const dealInr = Math.round(viewingOrder.AmountDueMinor / 100);
        const listInr = viewingOrder.PlanSnapshot?.listPriceInr ?? dealInr;
        const discountInr = Math.max(0, listInr - dealInr);
        const latestInvite = viewingOrder.OwnerActivationInvites[0];
        const isActivated = Boolean(
          viewingOrder.AppliedAt || latestInvite?.ConsumedAt
        );
        const limits = viewingOrder.PlanSnapshot?.limits;

        return (
          <SuperAdminModal
            open={true}
            onClose={() => setViewingOrder(null)}
            title={`Order ${viewingOrder.InvoiceNumber}`}
            badge={
              <Badge
                variant={
                  viewingOrder.Status === "PAID"
                    ? "success"
                    : viewingOrder.Status === "PARTIAL"
                      ? "warning"
                      : "secondary"
                }
              >
                {viewingOrder.Status}
              </Badge>
            }
            description={`${viewingOrder.BuyerInstitution}${
              isActivated
                ? " · Account Activated"
                : latestInvite
                  ? " · Activation Invite Sent"
                  : ""
            }`}
            footer={
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewingOrder(null)}
                >
                  Close
                </Button>
                <Link href={`/super-admin/invoices?order=${viewingOrder.OrderSID}`}>
                  <Button type="button" className="gap-1.5">
                    <FileText className="size-4" />
                    View Invoice
                  </Button>
                </Link>
              </>
            }
          >
            <div className="space-y-5 text-sm">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      College & Contact
                    </p>
                    <p className="font-semibold text-foreground">
                      {viewingOrder.BuyerInstitution}
                    </p>
                    <p className="text-xs text-foreground">
                      {viewingOrder.BuyerName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {viewingOrder.BuyerEmailNormalized}
                    </p>
                    {viewingOrder.BuyerPhone ? (
                      <p className="text-xs text-muted-foreground">
                        {viewingOrder.BuyerPhone}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Plan & Pricing
                    </p>
                    <p className="font-semibold text-foreground">
                      {viewingOrder.PlanSnapshot?.planName || "—"} (
                      {viewingOrder.PlanSnapshot?.billingCycle || "Yearly"})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      List Price: ₹{listInr.toLocaleString("en-IN")}
                    </p>
                    {discountInr > 0 ? (
                      <p className="text-xs text-emerald-700">
                        Discount: −₹{discountInr.toLocaleString("en-IN")}
                      </p>
                    ) : null}
                    <p className="text-xs font-semibold text-foreground">
                      Final Price: {formatInr(viewingOrder.AmountDueMinor)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-border/60 p-3">
                    <p className="text-[11px] text-muted-foreground">Paid</p>
                    <p className="mt-0.5 font-semibold text-emerald-700">
                      {formatInr(verifiedMinor)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 p-3">
                    <p className="text-[11px] text-muted-foreground">Due</p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {formatInr(Math.max(0, viewingOrder.AmountDueMinor - verifiedMinor))}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 p-3">
                    <p className="text-[11px] text-muted-foreground">Issue Date</p>
                    <p className="mt-0.5 font-medium text-xs">
                      {formatDate(viewingOrder.PlanSnapshot?.issueDate || viewingOrder.CreatedAt)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 p-3">
                    <p className="text-[11px] text-muted-foreground">Due Date</p>
                    <p className="mt-0.5 font-medium text-xs">
                      {formatDate(viewingOrder.PlanSnapshot?.dueDate || viewingOrder.CreatedAt)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border/60 p-3">
                    <p className="text-[11px] text-muted-foreground">Term Start</p>
                    <p className="mt-0.5 font-medium text-xs">
                      {formatDate(viewingOrder.TermStartsAt)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 p-3">
                    <p className="text-[11px] text-muted-foreground">Term End</p>
                    <p className="mt-0.5 font-medium text-xs">
                      {formatDate(viewingOrder.TermEndsAt)}
                    </p>
                  </div>
                </div>

                {limits ? (
                  <div className="rounded-xl border border-border/60 p-4 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Plan Capacity Limits
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-muted-foreground">Institutes: </span>
                        <span className="font-semibold">
                          {limits.maxInstitutes === -1 ? "Unlimited" : limits.maxInstitutes}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Departments: </span>
                        <span className="font-semibold">
                          {limits.maxDepartments === -1 ? "Unlimited" : limits.maxDepartments}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Students: </span>
                        <span className="font-semibold">
                          {limits.maxStudents === -1 ? "Unlimited" : limits.maxStudents}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Mentors: </span>
                        <span className="font-semibold">
                          {limits.maxMentors === -1 ? "Unlimited" : limits.maxMentors}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : null}

                {viewingOrder.Notes ? (
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs">
                    <span className="font-bold text-muted-foreground uppercase tracking-wider">
                      Notes:{" "}
                    </span>
                    <span className="text-foreground">{viewingOrder.Notes}</span>
                  </div>
                ) : null}
            </div>
          </SuperAdminModal>
        );
      })() : null}

      {/* Edit Order Popup */}
      <SuperAdminModal
        open={Boolean(editingOrder)}
        onClose={() => setEditingOrder(null)}
        busy={savingEdit}
        title={editingOrder ? `Edit Order ${editingOrder.InvoiceNumber}` : ""}
        description="Update negotiated price, billing contact, or subscription dates."
        onSubmit={handleSaveEdit}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={savingEdit}
              onClick={() => setEditingOrder(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingEdit}>
              {savingEdit ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </>
        }
      >
        {editingOrder ? (
          <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>
                      Plan <RequiredStar />
                    </Label>
                    <ThemedSelect
                      value={editForm.planSid}
                      onChange={(val) => {
                        const listAmt = calcListPriceInr(
                          val,
                          editForm.billingCycle,
                          plans
                        );
                        setEditForm((p) => ({
                          ...p,
                          planSid: val,
                          negotiatedAmountInr: String(listAmt),
                        }));
                      }}
                      options={plans.map((p) => ({
                        value: p.PlanSID,
                        label: `${p.Name} (₹${calcListPriceInr(p.PlanSID, editForm.billingCycle, plans).toLocaleString("en-IN")}/${editForm.billingCycle === "Yearly" ? "yr" : "mo"})`,
                      }))}
                      placeholder="Select plan..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Billing Cycle <RequiredStar />
                    </Label>
                    <ThemedSelect
                      value={editForm.billingCycle}
                      onChange={(val) => {
                        const cycle = val === "Monthly" ? "Monthly" : "Yearly";
                        const listAmt = calcListPriceInr(
                          editForm.planSid,
                          cycle,
                          plans
                        );
                        setEditForm((p) => ({
                          ...p,
                          billingCycle: cycle,
                          negotiatedAmountInr: String(listAmt),
                        }));
                      }}
                      options={[
                        { value: "Yearly", label: "Yearly" },
                        { value: "Monthly", label: "Monthly" },
                      ]}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Negotiated Final Price (₹) <RequiredStar /></Label>
                    <Input
                      type="number"
                      min={0}
                      required
                      value={editForm.negotiatedAmountInr}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          negotiatedAmountInr: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>College / Institution Name <RequiredStar /></Label>
                    <Input
                      required
                      value={editForm.buyerInstitution}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          buyerInstitution: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Contact Person <RequiredStar /></Label>
                    <Input
                      required
                      value={editForm.buyerName}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, buyerName: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Billing Email <RequiredStar /></Label>
                    <Input
                      type="email"
                      required
                      value={editForm.buyerEmail}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, buyerEmail: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Phone</Label>
                    <Input
                      value={editForm.buyerPhone}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, buyerPhone: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label>Issue Date <RequiredStar /></Label>
                    <Input
                      type="date"
                      required
                      value={editForm.issueDate}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, issueDate: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Due Date <RequiredStar /></Label>
                    <Input
                      type="date"
                      required
                      value={editForm.dueDate}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, dueDate: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Term Start <RequiredStar /></Label>
                    <Input
                      type="date"
                      required
                      value={editForm.termStartsAt}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          termStartsAt: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Term End <RequiredStar /></Label>
                    <Input
                      type="date"
                      required
                      value={editForm.termEndsAt}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, termEndsAt: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Notes</Label>
                  <Input
                    value={editForm.notes}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, notes: e.target.value }))
                    }
                  />
                </div>

                <details className="rounded-xl border border-border/70 bg-muted/20 p-3.5">
                  <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-muted-foreground select-none">
                    Optional: Legal Billing, PO, GST & TDS
                  </summary>
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>Legal Billing Name (Trust)</Label>
                        <Input
                          value={editForm.legalBillingName}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, legalBillingName: e.target.value }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Buyer GSTIN</Label>
                        <Input
                          value={editForm.buyerGstin}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, buyerGstin: e.target.value.toUpperCase() }))
                          }
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label>PO Number</Label>
                        <Input
                          value={editForm.poNumber}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, poNumber: e.target.value }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>PO Date</Label>
                        <Input
                          type="date"
                          value={editForm.poDate}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, poDate: e.target.value }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Quotation No.</Label>
                        <Input
                          value={editForm.quotationNumber}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, quotationNumber: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label>TDS Deducted (₹)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={editForm.tdsAmountInr}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, tdsAmountInr: e.target.value }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>TDS Cert. Ref.</Label>
                        <Input
                          value={editForm.tdsCertificateRef}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, tdsCertificateRef: e.target.value }))
                          }
                        />
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium mt-5">
                        <input
                          type="checkbox"
                          checked={editForm.gstEnabled}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, gstEnabled: e.target.checked }))
                          }
                          className="size-4 accent-primary"
                        />
                        <span>GST (18%)</span>
                      </label>
                    </div>
                  </div>
                </details>
          </div>
        ) : null}
      </SuperAdminModal>

      {/* Delete Order Confirmation */}
      <AlertDialog
        open={Boolean(deletingOrder)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeletingOrder(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-1.5rem)] rounded-2xl p-6 sm:w-full sm:p-8">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Order?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deletingOrder?.InvoiceNumber}
              </span>{" "}
              ({deletingOrder?.BuyerInstitution})? Linked payments and invoice
              data for this order will also be removed. This action cannot be
              undone.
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
                "Delete Order"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

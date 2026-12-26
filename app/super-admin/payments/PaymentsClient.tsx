"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CheckCircle2,
  Eye,
  FileText,
  IndianRupee,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  XCircle,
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
import type { PlanSnapshotData } from "@/app/lib/billingSchema";

interface PaymentRow {
  PaymentSID: string;
  Method: string;
  AmountMinor: number;
  Reference: string | null;
  BankName: string | null;
  ReceivedAt: string;
  ProofNote: string | null;
  Remarks: string | null;
  Status: string;
  ReceiptNumber: string | null;
  BillingOrders: {
    OrderSID: string;
    InvoiceNumber: string;
    BuyerInstitution: string;
    BuyerName: string;
    BuyerEmailNormalized: string;
    AmountDueMinor: number;
    Status: string;
    PlanSnapshot: PlanSnapshotData;
  };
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

const PAYMENT_METHODS = [
  { value: "UPI", label: "UPI" },
  { value: "NEFT", label: "NEFT" },
  { value: "RTGS", label: "RTGS" },
  { value: "IMPS", label: "IMPS" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "CASH", label: "Cash" },
];

function RequiredStar() {
  return (
    <span className="ml-0.5 font-semibold text-red-600" aria-hidden="true">
      *
    </span>
  );
}

function toDateInput(iso?: string | null) {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

export function PaymentsClient() {
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "VERIFIED" | "REJECTED">("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [verifyingSid, setVerifyingSid] = useState<string | null>(null);

  const [viewingPayment, setViewingPayment] = useState<PaymentRow | null>(null);
  const [deletingPayment, setDeletingPayment] = useState<PaymentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deletingPayment) return;
    setDeleting(true);
    try {
      const res = await trackedFetch(
        `/api/super-admin/payments/${deletingPayment.PaymentSID}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to delete payment");
        return;
      }
      toast.success(
        `Payment ${deletingPayment.ReceiptNumber || ""} deleted`.trim()
      );
      setDeletingPayment(null);
      await loadData();
    } catch {
      toast.error("Failed to delete payment");
    } finally {
      setDeleting(false);
    }
  };
  const [editingPayment, setEditingPayment] = useState<PaymentRow | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    method: "UPI",
    amountInr: "",
    reference: "",
    bankName: "",
    receivedAt: "",
    proofNote: "",
    remarks: "",
  });

  const openEditModal = (p: PaymentRow) => {
    setEditingPayment(p);
    setEditForm({
      method: p.Method,
      amountInr: String(Math.round(p.AmountMinor / 100)),
      reference: p.Reference || "",
      bankName: p.BankName || "",
      receivedAt: toDateInput(p.ReceivedAt),
      proofNote: p.ProofNote || "",
      remarks: p.Remarks || "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    setSavingEdit(true);
    try {
      const res = await trackedFetch(
        `/api/super-admin/payments/${editingPayment.PaymentSID}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            method: editForm.method,
            amountInr: Number(editForm.amountInr || 0),
            reference: editForm.reference || null,
            bankName: editForm.bankName || null,
            receivedAt: editForm.receivedAt,
            proofNote: editForm.proofNote || null,
            remarks: editForm.remarks || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update payment");
        return;
      }
      toast.success("Payment updated successfully");
      setEditingPayment(null);
      await loadData();
    } catch {
      toast.error("Failed to update payment");
    } finally {
      setSavingEdit(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trackedFetch("/api/super-admin/payments");
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load payments");
        return;
      }
      setPayments(data.payments || []);
    } catch {
      toast.error("Failed to load payments");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerifyPayment = async (
    paymentSid: string,
    action: "VERIFY" | "REJECT"
  ) => {
    setVerifyingSid(paymentSid);
    try {
      const res = await trackedFetch(
        `/api/super-admin/payments/${paymentSid}/verify`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Verification failed");
        return;
      }
      toast.success(
        action === "VERIFY"
          ? `Verified! Receipt ${data.payment.ReceiptNumber}`
          : "Payment rejected"
      );
      await loadData();
    } catch {
      toast.error("Failed to update payment status");
    } finally {
      setVerifyingSid(null);
    }
  };

  const stats = useMemo(() => {
    let pending = 0;
    let verified = 0;
    let totalMinor = 0;
    for (const p of payments) {
      if (p.Status === "PENDING") pending += 1;
      if (p.Status === "VERIFIED") {
        verified += 1;
        totalMinor += p.AmountMinor;
      }
    }
    return { total: payments.length, pending, verified, totalMinor };
  }, [payments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== "ALL" && p.Status !== statusFilter) return false;
      if (!q) return true;
      return (
        (p.ReceiptNumber || "").toLowerCase().includes(q) ||
        (p.Reference || "").toLowerCase().includes(q) ||
        p.Method.toLowerCase().includes(q) ||
        p.BillingOrders.InvoiceNumber.toLowerCase().includes(q) ||
        p.BillingOrders.BuyerInstitution.toLowerCase().includes(q)
      );
    });
  }, [payments, search, statusFilter]);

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
            Payments
          </h1>
          <p className="text-sm text-muted-foreground">
            Record and verify manual payments (UPI, NEFT, RTGS, Cheque, Cash) against college orders.
          </p>
        </div>
        <Link href="/super-admin/payments/create">
          <Button className="gap-2">
            <Plus className="size-4" />
            Record Payment
          </Button>
        </Link>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Total Payments</p>
            <p className="mt-1 text-2xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Pending Verification</p>
            <p className="mt-1 text-2xl font-bold text-amber-600">{stats.pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Verified Receipts</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">{stats.verified}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Total Collected</p>
            <p className="mt-1 text-2xl font-bold">{formatInr(stats.totalMinor)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search receipt #, UTR/ref, college, invoice #..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["ALL", "PENDING", "VERIFIED", "REJECTED"] as const).map((st) => (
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

      {/* Payments Table */}
      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="mr-2 size-5 animate-spin" />
            Loading payments...
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<IndianRupee className="size-8" />}
          title="No payments recorded yet"
          description="Click 'Record Payment' to log a UPI, NEFT, Cheque, or Cash payment."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Receipt No.</TableHead>
                <TableHead>College</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((p) => (
                <TableRow key={p.PaymentSID} className="group">
                  <TableCell className="font-mono text-xs font-semibold">
                    {p.ReceiptNumber || "Pending"}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-sm text-foreground">
                      {p.BillingOrders.BuyerInstitution}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.BillingOrders.BuyerEmailNormalized}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-medium text-foreground">
                      {p.BillingOrders.PlanSnapshot?.planName || "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDate(p.ReceivedAt)}
                  </TableCell>
                  <TableCell className="font-bold text-sm">
                    {formatInr(p.AmountMinor)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        p.Status === "VERIFIED"
                          ? "success"
                          : p.Status === "PENDING"
                            ? "warning"
                            : "destructive"
                      }
                    >
                      {p.Status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {p.Status === "PENDING" ? (
                        <>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={verifyingSid === p.PaymentSID}
                            onClick={() =>
                              handleVerifyPayment(p.PaymentSID, "VERIFY")
                            }
                            title="Verify Payment"
                            aria-label="Verify payment"
                            className="size-8 text-emerald-700 hover:text-emerald-800"
                          >
                            <CheckCircle2 className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={verifyingSid === p.PaymentSID}
                            onClick={() =>
                              handleVerifyPayment(p.PaymentSID, "REJECT")
                            }
                            title="Reject Payment"
                            aria-label="Reject payment"
                            className="size-8 text-destructive hover:text-destructive"
                          >
                            <XCircle className="size-4" />
                          </Button>
                        </>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setViewingPayment(p)}
                        title="View Payment Details"
                        aria-label={`View payment ${p.ReceiptNumber || p.PaymentSID}`}
                        className="size-8 text-muted-foreground hover:text-foreground"
                      >
                        <Eye className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(p)}
                        title="Edit Payment"
                        aria-label={`Edit payment ${p.ReceiptNumber || p.PaymentSID}`}
                        className="size-8 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingPayment(p)}
                        title="Delete Payment"
                        aria-label={`Delete payment ${p.ReceiptNumber || p.PaymentSID}`}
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
              itemLabel="payments"
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </div>
        </Card>
      )}

      {/* View Payment Details Popup */}
      <SuperAdminModal
        open={Boolean(viewingPayment)}
        onClose={() => setViewingPayment(null)}
        maxWidthClass="max-w-2xl"
        title={
          viewingPayment
            ? `Payment ${viewingPayment.ReceiptNumber || "Pending"}`
            : ""
        }
        badge={
          viewingPayment ? (
            <Badge
              variant={
                viewingPayment.Status === "VERIFIED"
                  ? "success"
                  : viewingPayment.Status === "PENDING"
                    ? "warning"
                    : "destructive"
              }
            >
              {viewingPayment.Status}
            </Badge>
          ) : null
        }
        description={viewingPayment?.BillingOrders.BuyerInstitution}
        footer={
          viewingPayment ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setViewingPayment(null)}
              >
                Close
              </Button>
              <Link
                href={`/super-admin/invoices?order=${viewingPayment.BillingOrders.OrderSID}`}
              >
                <Button type="button" className="gap-1.5">
                  <FileText className="size-4" />
                  View Invoice
                </Button>
              </Link>
            </>
          ) : null
        }
      >
        {viewingPayment ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  College & Order
                </p>
                <p className="font-semibold text-foreground">
                  {viewingPayment.BillingOrders.BuyerInstitution}
                </p>
                <p className="font-mono">
                  Invoice: {viewingPayment.BillingOrders.InvoiceNumber}
                </p>
                <p className="text-xs text-muted-foreground">
                  Plan: {viewingPayment.BillingOrders.PlanSnapshot?.planName || "—"} (
                  {viewingPayment.BillingOrders.PlanSnapshot?.billingCycle || "Yearly"})
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Payment Method
                </p>
                <p className="font-semibold text-foreground">
                  {viewingPayment.Method}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  Ref / UTR: {viewingPayment.Reference || "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Bank: {viewingPayment.BankName || "—"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border/60 p-3">
                <p className="text-[11px] text-muted-foreground">Amount</p>
                <p className="mt-0.5 font-bold text-emerald-700">
                  {formatInr(viewingPayment.AmountMinor)}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 p-3">
                <p className="text-[11px] text-muted-foreground">Received Date</p>
                <p className="mt-0.5 font-medium text-xs">
                  {formatDate(viewingPayment.ReceivedAt)}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 p-3">
                <p className="text-[11px] text-muted-foreground">Receipt No.</p>
                <p className="mt-0.5 font-mono text-xs font-semibold">
                  {viewingPayment.ReceiptNumber || "Pending"}
                </p>
              </div>
            </div>

            {viewingPayment.ProofNote ? (
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs">
                <span className="font-bold uppercase tracking-wider text-muted-foreground">
                  Proof Note:{" "}
                </span>
                <span>{viewingPayment.ProofNote}</span>
              </div>
            ) : null}

            {viewingPayment.Remarks ? (
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs">
                <span className="font-bold uppercase tracking-wider text-muted-foreground">
                  Remarks:{" "}
                </span>
                <span>{viewingPayment.Remarks}</span>
              </div>
            ) : null}
          </div>
        ) : null}
      </SuperAdminModal>

      {/* Edit Payment Popup */}
      <SuperAdminModal
        open={Boolean(editingPayment)}
        onClose={() => setEditingPayment(null)}
        busy={savingEdit}
        maxWidthClass="max-w-xl"
        title={
          editingPayment
            ? `Edit Payment ${editingPayment.ReceiptNumber || ""}`
            : ""
        }
        description={editingPayment?.BillingOrders.BuyerInstitution}
        onSubmit={handleSaveEdit}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={savingEdit}
              onClick={() => setEditingPayment(null)}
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
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>
                Payment Method <RequiredStar />
              </Label>
              <ThemedSelect
                value={editForm.method}
                onChange={(val) => setEditForm((p) => ({ ...p, method: val }))}
                options={PAYMENT_METHODS}
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                Amount Received (₹) <RequiredStar />
              </Label>
              <Input
                type="number"
                min={1}
                required
                value={editForm.amountInr}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, amountInr: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Transaction / UTR / Cheque No.</Label>
              <Input
                value={editForm.reference}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, reference: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                Received Date <RequiredStar />
              </Label>
              <Input
                type="date"
                required
                value={editForm.receivedAt}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, receivedAt: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Bank Name</Label>
              <Input
                value={editForm.bankName}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, bankName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Proof Note</Label>
              <Input
                value={editForm.proofNote}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, proofNote: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Remarks</Label>
            <Input
              value={editForm.remarks}
              onChange={(e) =>
                setEditForm((p) => ({ ...p, remarks: e.target.value }))
              }
            />
          </div>
        </div>
      </SuperAdminModal>

      {/* Delete Payment Confirmation */}
      <AlertDialog
        open={Boolean(deletingPayment)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeletingPayment(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-1.5rem)] rounded-2xl p-6 sm:w-full sm:p-8">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Payment?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete payment{" "}
              <span className="font-semibold text-foreground">
                {deletingPayment?.ReceiptNumber || "Pending"}
              </span>{" "}
              ({deletingPayment ? formatInr(deletingPayment.AmountMinor) : ""})?
              The parent order status will be recalculated automatically. This
              action cannot be undone.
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
                "Delete Payment"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

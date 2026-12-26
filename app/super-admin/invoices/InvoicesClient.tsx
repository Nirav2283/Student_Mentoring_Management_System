"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  Download,
  FileText,
  Loader2,
  Mail,
  Printer,
  Search,
  Trash2,
} from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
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
import {
  amountInWordsInr,
  computeInvoiceTotals,
  getDisplayInvoiceStatus,
  getIncludedFeatureLabels,
  INVOICE_TERMS_AND_CONDITIONS,
  type PlanSnapshotData,
} from "@/app/lib/billingSchema";

interface SellerDetails {
  legalName: string;
  address: string;
  billingEmail: string;
  phone: string;
  gstin: string | null;
  pan: string | null;
  website: string;
  sacCode: string;
  bankAccountHolder: string | null;
  bankName: string | null;
  bankBranch: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  upiId: string | null;
  chequePayableName: string | null;
}

interface InvoicePayment {
  PaymentSID: string;
  Method: string;
  AmountMinor: number;
  Reference: string | null;
  ReceivedAt: string;
  Status: string;
  ReceiptNumber: string | null;
}

interface InvoiceRow {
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
  PaymentInstructions: string | null;
  CreatedAt: string;
  ManualPayments: InvoicePayment[];
  Colleges: {
    CollegeSID: string;
    CollegeName: string;
    CollegeCode: string;
  } | null;
}

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatInr(minor: number) {
  return `₹${Math.round(minor / 100).toLocaleString("en-IN")}`;
}

export function InvoicesClient() {
  const searchParams = useSearchParams();
  const orderParam = searchParams.get("order");

  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [seller, setSeller] = useState<SellerDetails | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<InvoiceRow | null>(null);
  const [emailingSid, setEmailingSid] = useState<string | null>(null);
  const [downloadingSid, setDownloadingSid] = useState<string | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<InvoiceRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deletingInvoice) return;
    setDeleting(true);
    try {
      const res = await trackedFetch(
        `/api/super-admin/orders/${deletingInvoice.OrderSID}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to delete invoice");
        return;
      }
      toast.success(`Invoice ${deletingInvoice.InvoiceNumber} deleted`);
      if (selected?.OrderSID === deletingInvoice.OrderSID) {
        setSelected(null);
      }
      setDeletingInvoice(null);
      await loadInvoices();
    } catch {
      toast.error("Failed to delete invoice");
    } finally {
      setDeleting(false);
    }
  };

  const handleDownload = async (inv: InvoiceRow) => {
    setDownloadingSid(inv.OrderSID);
    try {
      const res = await fetch(`/api/super-admin/invoices/${inv.OrderSID}/download`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Failed to download invoice");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${inv.InvoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${inv.InvoiceNumber}.pdf`);
    } catch {
      toast.error("Failed to download invoice");
    } finally {
      setDownloadingSid(null);
    }
  };

  const handleEmailInvoice = async (inv: InvoiceRow) => {
    setEmailingSid(inv.OrderSID);
    try {
      const res = await trackedFetch(
        `/api/super-admin/invoices/${inv.OrderSID}/email`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to email invoice");
        return;
      }
      toast.success(`Invoice emailed to ${data.recipientEmail}`);
    } catch {
      toast.error("Failed to email invoice");
    } finally {
      setEmailingSid(null);
    }
  };

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trackedFetch("/api/super-admin/invoices");
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load invoices");
        return;
      }
      const rows: InvoiceRow[] = data.invoices || [];
      setInvoices(rows);
      if (data.seller) setSeller(data.seller);
      if (orderParam) {
        const match = rows.find((r) => r.OrderSID === orderParam);
        if (match) setSelected(match);
      }
    } catch {
      toast.error("Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, [orderParam]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (inv) =>
        inv.InvoiceNumber.toLowerCase().includes(q) ||
        inv.BuyerInstitution.toLowerCase().includes(q) ||
        inv.BuyerEmailNormalized.toLowerCase().includes(q) ||
        (inv.PlanSnapshot?.planName || "").toLowerCase().includes(q)
    );
  }, [invoices, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Invoices
          </h1>
          <p className="text-sm text-muted-foreground">
            View, print, and audit institutional invoices with plan snapshots, issue/due dates, and billing emails.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/super-admin/orders">
            <Button variant="outline">Orders</Button>
          </Link>
          <Link href="/super-admin/payments">
            <Button variant="outline">Payments</Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search invoice #, college, billing email, plan..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="mr-2 size-5 animate-spin" />
            Loading invoices...
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="size-8" />}
          title="No invoices found"
          description="Invoices are generated automatically when you create a college deal in Payments."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Invoice No.</TableHead>
                <TableHead>College</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((inv) => (
                <TableRow key={inv.OrderSID} className="group">
                  <TableCell className="font-mono text-xs font-semibold">
                    {inv.InvoiceNumber}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-sm">
                      {inv.BuyerInstitution}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {inv.BuyerEmailNormalized}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">
                      {inv.PlanSnapshot?.planName} ({inv.PlanSnapshot?.billingCycle})
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-bold text-sm">
                      {formatInr(inv.AmountDueMinor)}
                    </div>
                    {inv.PlanSnapshot?.listPriceInr >
                      Math.round(inv.AmountDueMinor / 100) ? (
                      <div className="text-xs line-through text-muted-foreground">
                        ₹{inv.PlanSnapshot.listPriceInr.toLocaleString("en-IN")}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {(() => {
                      const verifiedMinor = inv.ManualPayments.filter(
                        (p) => p.Status === "VERIFIED"
                      ).reduce((s, p) => s + p.AmountMinor, 0);
                      const t = computeInvoiceTotals(
                        inv.PlanSnapshot,
                        inv.AmountDueMinor,
                        verifiedMinor
                      );
                      const st = getDisplayInvoiceStatus(
                        inv.Status,
                        inv.PlanSnapshot?.dueDate || inv.CreatedAt,
                        t.balanceDueInr
                      );
                      return (
                        <Badge
                          variant={
                            st === "PAID"
                              ? "success"
                              : st === "OVERDUE"
                                ? "destructive"
                                : st === "PARTIAL"
                                  ? "warning"
                                  : "secondary"
                          }
                        >
                          {st}
                        </Badge>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={downloadingSid === inv.OrderSID}
                        onClick={() => handleDownload(inv)}
                        title="Download Invoice PDF"
                        aria-label={`Download invoice ${inv.InvoiceNumber}`}
                        className="size-8 text-muted-foreground hover:text-foreground"
                      >
                        {downloadingSid === inv.OrderSID ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Download className="size-4" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={emailingSid === inv.OrderSID}
                        onClick={() => handleEmailInvoice(inv)}
                        title={`Email Invoice to ${inv.BuyerEmailNormalized}`}
                        aria-label={`Email invoice ${inv.InvoiceNumber}`}
                        className="size-8 text-muted-foreground hover:text-foreground"
                      >
                        {emailingSid === inv.OrderSID ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Mail className="size-4" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingInvoice(inv)}
                        title="Delete Invoice"
                        aria-label={`Delete invoice ${inv.InvoiceNumber}`}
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
              itemLabel="invoices"
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </div>
        </Card>
      )}

      {/* Printable Invoice Modal */}
      <SuperAdminModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        maxWidthClass="max-w-3xl"
        title={selected ? `Invoice ${selected.InvoiceNumber}` : ""}
        badge={
          selected ? (
            <Badge variant={selected.Status === "PAID" ? "success" : "warning"}>
              {selected.Status}
            </Badge>
          ) : null
        }
        description={selected?.BuyerInstitution}
        headerActions={
          <div className="flex items-center gap-2">
            {selected ? (
              <Button
                size="sm"
                variant="outline"
                disabled={downloadingSid === selected.OrderSID}
                onClick={() => handleDownload(selected)}
                className="gap-2"
              >
                <Download className="size-4" />
                Download PDF
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="gap-2"
            >
              <Printer className="size-4" />
              Print / Save PDF
            </Button>
          </div>
        }
        footer={
          <Button
            type="button"
            variant="outline"
            onClick={() => setSelected(null)}
          >
            Close
          </Button>
        }
      >
        {selected ? (
          <InvoiceDocument invoice={selected} seller={seller} />
        ) : null}
      </SuperAdminModal>

      {/* Delete Invoice Confirmation */}
      <AlertDialog
        open={Boolean(deletingInvoice)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeletingInvoice(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-1.5rem)] rounded-2xl p-6 sm:w-full sm:p-8">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Invoice?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete invoice{" "}
              <span className="font-semibold text-foreground">
                {deletingInvoice?.InvoiceNumber}
              </span>{" "}
              ({deletingInvoice?.BuyerInstitution})? Its linked order and
              payments will also be removed. This action cannot be undone.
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
                "Delete Invoice"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InvoiceDocument({
  invoice,
  seller,
}: {
  invoice: InvoiceRow;
  seller: SellerDetails | null;
}) {
  const snap = invoice.PlanSnapshot;
  const issue = snap?.issueDate || invoice.CreatedAt;
  const due = snap?.dueDate || invoice.CreatedAt;
  const verifiedPayments = invoice.ManualPayments.filter(
    (p) => p.Status === "VERIFIED"
  );
  const verifiedPaidMinor = verifiedPayments.reduce(
    (sum, p) => sum + p.AmountMinor,
    0
  );
  const totals = computeInvoiceTotals(snap, invoice.AmountDueMinor, verifiedPaidMinor);
  const displayStatus = getDisplayInvoiceStatus(
    invoice.Status,
    due,
    totals.balanceDueInr
  );
  const features = snap ? getIncludedFeatureLabels(snap) : { mentora: [], ai: [] };
  const includedLabels = [...features.mentora, ...features.ai]
    .filter((f) => f.included)
    .map((f) => f.label);

  const companyTitle =
    seller?.legalName && seller.legalName !== "Mentora"
      ? seller.legalName
      : "Mentora";
  const fmtMoney = (amt: number) =>
    `₹${Number(amt || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="bg-white text-black rounded-lg border border-neutral-300 p-6 sm:p-8 space-y-5 font-sans">
      {/* Top Header: Mentora Logo (left) + Centered Title & Contact */}
      <div className="relative flex flex-col items-center justify-center gap-2 pb-3 border-b-2 border-black sm:flex-row sm:min-h-[64px]">
        <div className="sm:absolute sm:left-0 sm:top-0">
          <img
            src="/Mentora.png"
            alt="Mentora"
            className="h-10 w-auto object-contain object-left"
          />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-black">
            {companyTitle}
          </h2>
          <p className="text-[11px] text-neutral-700">
            {[
              seller?.billingEmail ? `Email: ${seller.billingEmail}` : "",
              seller?.phone ? `Mobile Number: ${seller.phone}` : "",
              seller?.gstin ? `GSTIN: ${seller.gstin}` : "",
              seller?.pan ? `PAN: ${seller.pan}` : "",
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
          {seller?.address ? (
            <p className="text-[11px] text-neutral-500">{seller.address}</p>
          ) : null}
        </div>
      </div>

      {/* Centered Document Title */}
      <div className="text-center">
        <h3 className="text-lg font-bold text-black">
          {totals.gstEnabled ? "Tax Invoice" : "Commercial Invoice"}
        </h3>
      </div>

      {/* 2-Column Client & Invoice Metadata */}
      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
        <div className="space-y-1">
          <div className="grid grid-cols-[90px_10px_1fr]">
            <span className="font-bold text-black">Client Name</span>
            <span>:</span>
            <span>{invoice.BuyerInstitution}</span>
          </div>
          {snap?.legalBillingName ? (
            <div className="grid grid-cols-[90px_10px_1fr]">
              <span className="font-bold text-black">Legal Name</span>
              <span>:</span>
              <span>{snap.legalBillingName}</span>
            </div>
          ) : null}
          <div className="grid grid-cols-[90px_10px_1fr]">
            <span className="font-bold text-black">Contact</span>
            <span>:</span>
            <span>{invoice.BuyerName}</span>
          </div>
          {invoice.BuyerPhone ? (
            <div className="grid grid-cols-[90px_10px_1fr]">
              <span className="font-bold text-black">Mobile</span>
              <span>:</span>
              <span>{invoice.BuyerPhone}</span>
            </div>
          ) : null}
          <div className="grid grid-cols-[90px_10px_1fr]">
            <span className="font-bold text-black">Email</span>
            <span>:</span>
            <span className="break-all">{invoice.BuyerEmailNormalized}</span>
          </div>
          {snap?.billingAddress || snap?.billingState || snap?.billingPinCode ? (
            <div className="grid grid-cols-[90px_10px_1fr]">
              <span className="font-bold text-black">Address</span>
              <span>:</span>
              <span>
                {[
                  snap.billingAddress,
                  [snap.billingState, snap.billingPinCode].filter(Boolean).join(" – "),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </div>
          ) : null}
          {snap?.buyerGstin ? (
            <div className="grid grid-cols-[90px_10px_1fr]">
              <span className="font-bold text-black">GSTIN</span>
              <span>:</span>
              <span className="font-mono">{snap.buyerGstin}</span>
            </div>
          ) : null}
          {snap?.poNumber ? (
            <div className="grid grid-cols-[90px_10px_1fr]">
              <span className="font-bold text-black">PO No</span>
              <span>:</span>
              <span>
                {snap.poNumber}
                {snap.poDate ? ` (${formatDate(snap.poDate)})` : ""}
              </span>
            </div>
          ) : null}
        </div>

        <div className="space-y-1 sm:justify-self-end sm:min-w-[230px]">
          <div className="grid grid-cols-[92px_10px_1fr]">
            <span className="font-bold text-black">Invoice No</span>
            <span>:</span>
            <span className="font-mono font-semibold">{invoice.InvoiceNumber}</span>
          </div>
          <div className="grid grid-cols-[92px_10px_1fr]">
            <span className="font-bold text-black">Invoice Date</span>
            <span>:</span>
            <span>{formatDate(issue)}</span>
          </div>
          <div className="grid grid-cols-[92px_10px_1fr]">
            <span className="font-bold text-black">Due Date</span>
            <span>:</span>
            <span>{formatDate(due)}</span>
          </div>
          <div className="grid grid-cols-[92px_10px_1fr]">
            <span className="font-bold text-black">Order ID</span>
            <span>:</span>
            <span className="font-mono">{invoice.OrderSID}</span>
          </div>
          {snap?.quotationNumber ? (
            <div className="grid grid-cols-[92px_10px_1fr]">
              <span className="font-bold text-black">Quotation No</span>
              <span>:</span>
              <span>{snap.quotationNumber}</span>
            </div>
          ) : null}
          <div className="grid grid-cols-[92px_10px_1fr]">
            <span className="font-bold text-black">Status</span>
            <span>:</span>
            <span
              className={`font-bold ${displayStatus === "PAID"
                ? "text-emerald-700"
                : displayStatus === "OVERDUE"
                  ? "text-red-700"
                  : "text-amber-700"
                }`}
            >
              {displayStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Solid Black Header Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-black text-white">
              <th className="px-3 py-2 text-left font-semibold w-12">S No</th>
              <th className="px-3 py-2 text-left font-semibold">Services</th>
              <th className="px-3 py-2 text-left font-semibold w-20">SAC</th>
              <th className="px-3 py-2 text-left font-semibold w-20">Cycle</th>
              <th className="px-3 py-2 text-right font-semibold w-24">Rate</th>
              <th className="px-3 py-2 text-center font-semibold w-12">Qty</th>
              <th className="px-3 py-2 text-right font-semibold w-28">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-neutral-200 align-top">
              <td className="px-3 py-2.5">1</td>
              <td className="px-3 py-2.5">
                <div className="font-semibold text-black">
                  {snap?.planName} Plan Subscription
                </div>
                <div className="mt-0.5 text-[11px] text-neutral-600">
                  Term: {formatDate(invoice.TermStartsAt)} – {formatDate(invoice.TermEndsAt)} ·{" "}
                  Inst: {snap?.limits?.maxInstitutes === -1 ? "Unlimited" : snap?.limits?.maxInstitutes},{" "}
                  Depts: {snap?.limits?.maxDepartments === -1 ? "Unlimited" : snap?.limits?.maxDepartments},{" "}
                  Students: {snap?.limits?.maxStudents === -1 ? "Unlimited" : snap?.limits?.maxStudents},{" "}
                  Mentors: {snap?.limits?.maxMentors === -1 ? "Unlimited" : snap?.limits?.maxMentors}
                </div>
                {includedLabels.length > 0 ? (
                  <div className="mt-0.5 text-[10.5px] text-neutral-500">
                    Includes: {includedLabels.join(", ")}
                  </div>
                ) : null}
              </td>
              <td className="px-3 py-2.5 font-mono">
                {totals.gstEnabled ? snap?.sacCode || seller?.sacCode || "998314" : "—"}
              </td>
              <td className="px-3 py-2.5">{snap?.billingCycle || "Yearly"}</td>
              <td className="px-3 py-2.5 text-right">
                {totals.listPriceInr.toLocaleString("en-IN")}
              </td>
              <td className="px-3 py-2.5 text-center">1</td>
              <td className="px-3 py-2.5 text-right font-medium">
                {fmtMoney(totals.listPriceInr)}
              </td>
            </tr>
            {totals.discountInr > 0 ? (
              <tr className="border-b border-neutral-200 text-emerald-700">
                <td className="px-3 py-2">2</td>
                <td className="px-3 py-2">Negotiated Deal Discount</td>
                <td className="px-3 py-2">—</td>
                <td className="px-3 py-2">—</td>
                <td className="px-3 py-2 text-right">
                  −{totals.discountInr.toLocaleString("en-IN")}
                </td>
                <td className="px-3 py-2 text-center">1</td>
                <td className="px-3 py-2 text-right">
                  − {fmtMoney(totals.discountInr)}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Right-Aligned Summary Block */}
      <div className="flex justify-end">
        <div className="w-full max-w-[300px] space-y-1 text-xs">
          <div className="grid grid-cols-[1fr_14px_110px]">
            <span className="text-right text-neutral-700">Sub Total</span>
            <span className="text-center">:</span>
            <span className="text-right">{fmtMoney(totals.taxableInr)}</span>
          </div>
          {totals.gstEnabled ? (
            <>
              {totals.supplyType === "INTRA_STATE" ? (
                <>
                  <div className="grid grid-cols-[1fr_14px_110px]">
                    <span className="text-right text-neutral-700">
                      CGST @ {totals.gstRatePercent / 2}%
                    </span>
                    <span className="text-center">:</span>
                    <span className="text-right">{fmtMoney(totals.cgstInr)}</span>
                  </div>
                  <div className="grid grid-cols-[1fr_14px_110px]">
                    <span className="text-right text-neutral-700">
                      SGST @ {totals.gstRatePercent / 2}%
                    </span>
                    <span className="text-center">:</span>
                    <span className="text-right">{fmtMoney(totals.sgstInr)}</span>
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-[1fr_14px_110px]">
                  <span className="text-right text-neutral-700">
                    IGST @ {totals.gstRatePercent}%
                  </span>
                  <span className="text-center">:</span>
                  <span className="text-right">{fmtMoney(totals.igstInr)}</span>
                </div>
              )}
              <div className="grid grid-cols-[1fr_14px_110px]">
                <span className="text-right text-neutral-700">
                  GST @ {totals.gstRatePercent}%
                </span>
                <span className="text-center">:</span>
                <span className="text-right">{fmtMoney(totals.taxTotalInr)}</span>
              </div>
            </>
          ) : null}
          {totals.tdsInr > 0 ? (
            <div className="grid grid-cols-[1fr_14px_110px] text-blue-700">
              <span className="text-right">TDS Deducted</span>
              <span className="text-center">:</span>
              <span className="text-right">− {fmtMoney(totals.tdsInr)}</span>
            </div>
          ) : null}
          <div className="grid grid-cols-[1fr_14px_110px] pt-1 font-bold text-black text-sm">
            <span className="text-right">Invoice Total</span>
            <span className="text-center">:</span>
            <span className="text-right">
              {fmtMoney(Math.max(0, totals.grandTotalInr - totals.tdsInr))}
            </span>
          </div>
        </div>
      </div>

      {/* Bordered Box 1: Amount in Words */}
      <div className="border border-neutral-800 px-3 py-2 text-xs">
        <span className="font-bold text-black">Amount in Words: </span>
        <span>
          {amountInWordsInr(Math.max(0, totals.grandTotalInr - totals.tdsInr))}
        </span>
      </div>

      {/* Bordered Box 2: Payment Details */}
      <div className="border border-neutral-800 px-4 py-3 text-xs space-y-1.5">
        <p className="text-center font-bold text-black text-sm">
          Payment Details:
        </p>
        <div className="mx-auto max-w-md space-y-1">
          {seller?.bankAccountHolder ? (
            <div className="grid grid-cols-[120px_10px_1fr]">
              <span className="font-bold">Account Holder</span>
              <span>:</span>
              <span>{seller.bankAccountHolder}</span>
            </div>
          ) : null}
          {seller?.bankName ? (
            <div className="grid grid-cols-[120px_10px_1fr]">
              <span className="font-bold">Bank Name</span>
              <span>:</span>
              <span>
                {seller.bankName}
                {seller.bankBranch ? `, ${seller.bankBranch}` : ""}
              </span>
            </div>
          ) : null}
          {seller?.bankAccountNumber ? (
            <div className="grid grid-cols-[120px_10px_1fr]">
              <span className="font-bold">A/C & IFSC</span>
              <span>:</span>
              <span>
                {seller.bankAccountNumber}
                {seller.bankIfsc ? ` | IFSC: ${seller.bankIfsc}` : ""}
              </span>
            </div>
          ) : null}
          {seller?.upiId ? (
            <div className="grid grid-cols-[120px_10px_1fr]">
              <span className="font-bold">UPI Number</span>
              <span>:</span>
              <span>{seller.upiId}</span>
            </div>
          ) : null}
          {verifiedPayments.map((p) => (
            <div
              key={p.PaymentSID}
              className="grid grid-cols-[120px_10px_1fr] text-emerald-800"
            >
              <span className="font-bold">Verified Receipt</span>
              <span>:</span>
              <span>
                {p.ReceiptNumber || "Verified"} ({p.Method}
                {p.Reference ? `, Ref: ${p.Reference}` : ""}) —{" "}
                {formatInr(p.AmountMinor)} on {formatDate(p.ReceivedAt)}
              </span>
            </div>
          ))}
          {!seller?.bankAccountNumber &&
            !seller?.upiId &&
            verifiedPayments.length === 0 ? (
            <div className="grid grid-cols-[120px_10px_1fr]">
              <span className="font-bold">Payment Mode</span>
              <span>:</span>
              <span>
                {invoice.PaymentInstructions ||
                  "NEFT / RTGS / UPI / Cheque (quote invoice number as reference)"}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bordered Box 3: 2-Column Terms & Conditions + Signatory */}
      <div className="grid grid-cols-1 border border-neutral-800 sm:grid-cols-[1.65fr_1fr]">
        <div className="p-3 sm:border-r border-b sm:border-b-0 border-neutral-800 space-y-1">
          <p className="font-bold text-black text-xs">Terms and Conditions</p>
          <ul className="list-disc pl-4 space-y-0.5 text-[10.5px] leading-snug text-neutral-800">
            {INVOICE_TERMS_AND_CONDITIONS.map((term) => (
              <li key={term}>{term}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col justify-end items-center p-4 min-h-[150px] text-center">
          <div className="w-36 border-t border-neutral-500 pt-1 text-[11px] text-neutral-600">
            Authorized Signatory
          </div>
          <p className="mt-3 self-end text-xs font-bold text-black">
            For {companyTitle}
          </p>
        </div>
      </div>

      {/* Centered Footer */}
      <p className="text-center text-xs text-neutral-700 pt-1">Thank You</p>
    </div>
  );
}

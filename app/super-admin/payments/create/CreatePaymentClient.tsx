"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/app/components/ui/card";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import { trackedFetch } from "@/app/lib/trackedFetch";

interface OrderOption {
  OrderSID: string;
  InvoiceNumber: string;
  BuyerInstitution: string;
  AmountDueMinor: number;
  Status: string;
  ManualPayments: Array<{
    AmountMinor: number;
    Status: string;
  }>;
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

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getRemainingInr(order: OrderOption) {
  const verifiedMinor = order.ManualPayments.filter(
    (p) => p.Status === "VERIFIED"
  ).reduce((s, p) => s + p.AmountMinor, 0);
  return Math.max(0, Math.round((order.AmountDueMinor - verifiedMinor) / 100));
}

function RequiredStar() {
  return (
    <span className="ml-0.5 font-semibold text-red-600" aria-hidden="true">
      *
    </span>
  );
}

export function CreatePaymentClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderParam = searchParams.get("order");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [orders, setOrders] = useState<OrderOption[]>([]);

  const [form, setForm] = useState({
    orderSid: "",
    method: "UPI",
    amountInr: "",
    reference: "",
    bankName: "",
    receivedAt: todayIsoDate(),
    proofNote: "",
    remarks: "",
    verifyImmediately: true,
  });

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await trackedFetch("/api/super-admin/payments");
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Failed to load orders");
          return;
        }
        const loadedOrders: OrderOption[] = data.orders || [];
        setOrders(loadedOrders);

        const unpaid = loadedOrders.filter((o) => o.Status !== "PAID");
        const match =
          (orderParam && loadedOrders.find((o) => o.OrderSID === orderParam)) ||
          unpaid[0];
        if (match) {
          setForm((prev) => ({
            ...prev,
            orderSid: match.OrderSID,
            amountInr: String(
              getRemainingInr(match) || Math.round(match.AmountDueMinor / 100)
            ),
          }));
        }
      } catch {
        toast.error("Failed to load orders");
      } finally {
        setLoading(false);
      }
    })();
  }, [orderParam]);

  const unpaidOrders = useMemo(
    () => orders.filter((o) => o.Status !== "PAID"),
    [orders]
  );

  const handleSelectOrder = (orderSid: string) => {
    const match = orders.find((o) => o.OrderSID === orderSid);
    setForm((prev) => ({
      ...prev,
      orderSid,
      amountInr: match
        ? String(getRemainingInr(match) || Math.round(match.AmountDueMinor / 100))
        : "",
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.orderSid) {
      toast.error("Please select an order");
      return;
    }
    setSaving(true);
    try {
      const res = await trackedFetch("/api/super-admin/payments/record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderSid: form.orderSid,
          method: form.method,
          amountInr: Number(form.amountInr || 0),
          reference: form.reference || null,
          bankName: form.bankName || null,
          receivedAt: form.receivedAt,
          proofNote: form.proofNote || null,
          remarks: form.remarks || null,
          verifyImmediately: form.verifyImmediately,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record payment");
        return;
      }
      toast.success(
        form.verifyImmediately
          ? `Payment verified (Receipt ${data.payment.ReceiptNumber})`
          : "Payment recorded as Pending Verification"
      );
      router.push("/super-admin/payments");
      router.refresh();
    } catch {
      toast.error("Failed to record payment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="space-y-1">
        <Link
          href="/super-admin/payments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back to Payments
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Record Manual Payment
        </h1>
        <p className="text-sm text-muted-foreground">
          Log a UPI, NEFT, RTGS, Cheque, or Cash payment received against a college order.
        </p>
      </div>

      <Card className="rounded-2xl">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base">Payment Details</CardTitle>
          <CardDescription>
            Verify immediately to generate a receipt and mark the order paid.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 size-5 animate-spin" />
              Loading orders...
            </div>
          ) : unpaidOrders.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                No unpaid orders available. Create an order first.
              </p>
              <Link href="/super-admin/orders/create">
                <Button>Create Order</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <Label>Order / Invoice <RequiredStar /></Label>
                <ThemedSelect
                  value={form.orderSid}
                  onChange={handleSelectOrder}
                  options={unpaidOrders.map((o) => ({
                    value: o.OrderSID,
                    label: `${o.InvoiceNumber} — ${o.BuyerInstitution} (Due: ₹${getRemainingInr(o).toLocaleString("en-IN")})`,
                  }))}
                  placeholder="Select unpaid order..."
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Payment Method <RequiredStar /></Label>
                  <ThemedSelect
                    value={form.method}
                    onChange={(val) => setForm((p) => ({ ...p, method: val }))}
                    options={PAYMENT_METHODS}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Amount Received (₹) <RequiredStar /></Label>
                  <Input
                    type="number"
                    min={1}
                    required
                    value={form.amountInr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, amountInr: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Transaction / UTR / Cheque No.</Label>
                  <Input
                    value={form.reference}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, reference: e.target.value }))
                    }
                    placeholder="e.g. UTR123456789"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Received Date <RequiredStar /></Label>
                  <Input
                    type="date"
                    required
                    value={form.receivedAt}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, receivedAt: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Bank Name (Optional)</Label>
                  <Input
                    value={form.bankName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, bankName: e.target.value }))
                    }
                    placeholder="e.g. HDFC Bank"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Proof / Remarks</Label>
                  <Input
                    value={form.proofNote}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, proofNote: e.target.value }))
                    }
                    placeholder="Verified screenshot"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/70 bg-muted/20 p-3.5 text-sm">
                <input
                  type="checkbox"
                  checked={form.verifyImmediately}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      verifyImmediately: e.target.checked,
                    }))
                  }
                  className="size-4 accent-primary"
                />
                <ShieldCheck className="size-4 text-emerald-600" />
                <span>Verify immediately & generate receipt</span>
              </label>

              <div className="flex items-center justify-end gap-3 border-t pt-5">
                <Link href="/super-admin/payments">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" disabled={saving} className="gap-2">
                  {saving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="size-4" />
                      Save Payment
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Save } from "lucide-react";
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
import { getYearlyPricing, type SubscriptionPlanDTO } from "@/app/lib/planSchema";

interface InquiryOption {
  DemoInquirySID: string;
  Name: string;
  Institution: string;
  Email: string;
  MobileNo: string | null;
  RequestedPlan: string | null;
}

interface CollegeOption {
  CollegeID: number;
  CollegeName: string;
  Email: string | null;
  Phone: string | null;
}

function todayIsoDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function addTermDate(startIso: string, cycle: "Monthly" | "Yearly") {
  const d = new Date(startIso || todayIsoDate());
  if (cycle === "Yearly") {
    d.setFullYear(d.getFullYear() + 1);
  } else {
    d.setMonth(d.getMonth() + 1);
  }
  return d.toISOString().slice(0, 10);
}

function calcListPriceInr(
  planSid: string,
  cycle: "Monthly" | "Yearly",
  list: SubscriptionPlanDTO[]
) {
  const plan = list.find((p) => p.PlanSID === planSid);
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

function RequiredStar() {
  return (
    <span className="ml-0.5 font-semibold text-red-600" aria-hidden="true">
      *
    </span>
  );
}

export function CreateOrderClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inquiryParam = searchParams.get("inquiry");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlanDTO[]>([]);
  const [colleges, setColleges] = useState<CollegeOption[]>([]);

  const [form, setForm] = useState({
    demoInquirySid: "",
    collegeId: "",
    planSid: "",
    billingCycle: "Yearly" as "Monthly" | "Yearly",
    negotiatedAmountInr: "",
    buyerName: "",
    buyerInstitution: "",
    buyerEmail: "",
    buyerPhone: "",
    issueDate: todayIsoDate(0),
    dueDate: todayIsoDate(7),
    termStartsAt: todayIsoDate(0),
    termEndsAt: addTermDate(todayIsoDate(0), "Yearly"),
    paymentInstructions: "Pay via NEFT/UPI and share UTR reference number.",
    notes: "",
    legalBillingName: "",
    billingAddress: "",
    billingState: "Gujarat",
    billingPinCode: "",
    buyerGstin: "",
    poNumber: "",
    poDate: "",
    quotationNumber: "",
    subscriptionType: "NEW" as "NEW" | "RENEWAL" | "UPGRADE",
    gstEnabled: false,
    gstRatePercent: 18,
    supplyType: "INTRA_STATE" as "INTRA_STATE" | "INTER_STATE",
    sacCode: "998314",
    reverseCharge: false,
    tdsAmountInr: "0",
    tdsCertificateRef: "",
  });

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await trackedFetch("/api/super-admin/orders");
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          toast.error(data.error || "Failed to load order options");
          return;
        }
        const loadedPlans: SubscriptionPlanDTO[] = data.plans || [];
        const loadedInquiries: InquiryOption[] = data.inquiries || [];
        setPlans(loadedPlans);
        setColleges(data.colleges || []);

        if (loadedPlans.length > 0) {
          const matchedInquiry = inquiryParam
            ? loadedInquiries.find((i) => i.DemoInquirySID === inquiryParam)
            : null;
          const matchedPlan =
            loadedPlans.find(
              (p) =>
                matchedInquiry?.RequestedPlan &&
                p.Name.toLowerCase() === matchedInquiry.RequestedPlan.toLowerCase()
            ) || loadedPlans[0];
          const listAmt = calcListPriceInr(matchedPlan.PlanSID, "Yearly", loadedPlans);

          setForm((prev) => ({
            ...prev,
            demoInquirySid: matchedInquiry?.DemoInquirySID || "",
            planSid: matchedPlan.PlanSID,
            billingCycle: "Yearly",
            negotiatedAmountInr: String(listAmt),
            buyerName: matchedInquiry?.Name || prev.buyerName,
            buyerInstitution: matchedInquiry?.Institution || prev.buyerInstitution,
            buyerEmail: matchedInquiry?.Email || prev.buyerEmail,
            buyerPhone: matchedInquiry?.MobileNo || prev.buyerPhone,
          }));
        }
      } catch {
        if (active) toast.error("Failed to load form options");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [inquiryParam]);

  const listPriceInr = useMemo(() => {
    if (!form.planSid) return 0;
    return calcListPriceInr(form.planSid, form.billingCycle, plans);
  }, [form.planSid, form.billingCycle, plans]);

  const handlePlanOrCycleChange = (
    nextPlanSid: string,
    nextCycle: "Monthly" | "Yearly"
  ) => {
    const listAmt = nextPlanSid ? calcListPriceInr(nextPlanSid, nextCycle, plans) : 0;
    setForm((prev) => ({
      ...prev,
      planSid: nextPlanSid,
      billingCycle: nextCycle,
      negotiatedAmountInr: String(listAmt),
      termEndsAt: addTermDate(prev.termStartsAt, nextCycle),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await trackedFetch("/api/super-admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planSid: form.planSid,
          billingCycle: form.billingCycle,
          negotiatedAmountInr: Number(form.negotiatedAmountInr || 0),
          collegeId: form.collegeId ? Number(form.collegeId) : null,
          demoInquirySid: form.demoInquirySid || null,
          buyerName: form.buyerName,
          buyerInstitution: form.buyerInstitution,
          buyerEmail: form.buyerEmail,
          buyerPhone: form.buyerPhone || null,
          issueDate: form.issueDate,
          dueDate: form.dueDate,
          termStartsAt: form.termStartsAt,
          termEndsAt: form.termEndsAt,
          paymentInstructions: form.paymentInstructions,
          notes: form.notes,
          legalBillingName: form.legalBillingName || null,
          billingAddress: form.billingAddress || null,
          billingState: form.billingState || null,
          billingPinCode: form.billingPinCode || null,
          buyerGstin: form.buyerGstin || null,
          poNumber: form.poNumber || null,
          poDate: form.poDate || null,
          quotationNumber: form.quotationNumber || null,
          subscriptionType: form.subscriptionType,
          gstEnabled: form.gstEnabled,
          gstRatePercent: Number(form.gstRatePercent || 18),
          supplyType: form.supplyType,
          placeOfSupply: form.billingState || null,
          sacCode: form.sacCode || "998314",
          reverseCharge: form.reverseCharge,
          tdsAmountInr: Number(form.tdsAmountInr || 0),
          tdsCertificateRef: form.tdsCertificateRef || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not create order");
        return;
      }
      toast.success(`Order ${data.order.InvoiceNumber} created`);
      router.push("/super-admin/orders");
      router.refresh();
    } catch {
      toast.error("Failed to create order");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="space-y-1">
        <Link
          href="/super-admin/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back to Orders
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Create New Order
        </h1>
        {/* <p className="text-sm text-muted-foreground">
          Set the plan, negotiated final price (e.g. ₹9,000 instead of ₹10,000), billing email, and subscription dates.
        </p> */}
      </div>

      <Card className="rounded-2xl">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base">Order Details</CardTitle>
          <CardDescription>
            An invoice will be generated automatically from this order.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 size-5 animate-spin" />
              Loading plans and options...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Plan <RequiredStar /></Label>
                  <ThemedSelect
                    value={form.planSid}
                    onChange={(val) =>
                      handlePlanOrCycleChange(val, form.billingCycle)
                    }
                    options={plans.map((p) => ({
                      value: p.PlanSID,
                      label: `${p.Name} (₹${calcListPriceInr(p.PlanSID, form.billingCycle, plans).toLocaleString("en-IN")}/${form.billingCycle === "Yearly" ? "yr" : "mo"})`,
                    }))}
                    placeholder="Select plan..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Billing Cycle <RequiredStar /></Label>
                  <ThemedSelect
                    value={form.billingCycle}
                    onChange={(val) =>
                      handlePlanOrCycleChange(
                        form.planSid,
                        val === "Monthly" ? "Monthly" : "Yearly"
                      )
                    }
                    options={[
                      { value: "Yearly", label: "Yearly" },
                      { value: "Monthly", label: "Monthly" },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>List Price (₹)</Label>
                  <Input
                    value={`₹${listPriceInr.toLocaleString("en-IN")}`}
                    disabled
                    className="bg-muted"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Negotiated Final Price (₹) <RequiredStar /></Label>
                  <Input
                    type="number"
                    min={0}
                    required
                    value={form.negotiatedAmountInr}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        negotiatedAmountInr: e.target.value,
                      }))
                    }
                    placeholder="e.g. 9000"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Existing College (Optional — leave blank for new college)</Label>
                <ThemedSelect
                  value={form.collegeId}
                  onChange={(val) => {
                    const col = colleges.find((c) => String(c.CollegeID) === val);
                    setForm((p) => ({
                      ...p,
                      collegeId: val,
                      buyerInstitution: col ? col.CollegeName : p.buyerInstitution,
                      buyerEmail: col?.Email || p.buyerEmail,
                      buyerPhone: col?.Phone || p.buyerPhone,
                    }));
                  }}
                  options={[
                    { value: "", label: "New College Onboarding" },
                    ...colleges.map((c) => ({
                      value: String(c.CollegeID),
                      label: c.CollegeName,
                    })),
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>College / Institution Name <RequiredStar /></Label>
                  <Input
                    required
                    value={form.buyerInstitution}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, buyerInstitution: e.target.value }))
                    }
                    placeholder="e.g. XYZ Institute of Technology"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Contact Person (HOD / Admin) <RequiredStar /></Label>
                  <Input
                    required
                    value={form.buyerName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, buyerName: e.target.value }))
                    }
                    placeholder="e.g. Prof. Amit Shah"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Billing / Official Email <RequiredStar /></Label>
                  <Input
                    type="email"
                    required
                    value={form.buyerEmail}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, buyerEmail: e.target.value }))
                    }
                    placeholder="admin@college.edu.in"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input
                    value={form.buyerPhone}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, buyerPhone: e.target.value }))
                    }
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Issue Date <RequiredStar /></Label>
                  <Input
                    type="date"
                    required
                    value={form.issueDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, issueDate: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Due Date <RequiredStar /></Label>
                  <Input
                    type="date"
                    required
                    value={form.dueDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, dueDate: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Term Start <RequiredStar /></Label>
                  <Input
                    type="date"
                    required
                    value={form.termStartsAt}
                    onChange={(e) => {
                      const start = e.target.value;
                      setForm((p) => ({
                        ...p,
                        termStartsAt: start,
                        termEndsAt: addTermDate(start, p.billingCycle),
                      }));
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Term End <RequiredStar /></Label>
                  <Input
                    type="date"
                    required
                    value={form.termEndsAt}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, termEndsAt: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Notes / Quotation Reference</Label>
                <Input
                  value={form.notes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, notes: e.target.value }))
                  }
                  placeholder="e.g. Negotiated after demo"
                />
              </div>

              {/* Optional Legal / GST / PO / TDS Section */}
              <details className="rounded-xl border border-border/70 bg-muted/20 p-4">
                <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-muted-foreground select-none">
                  Optional: Legal Billing, PO, GST & TDS Details
                </summary>
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Legal Billing Name (Trust / Society)</Label>
                      <Input
                        value={form.legalBillingName}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, legalBillingName: e.target.value }))
                        }
                        placeholder="e.g. ABC Education Trust"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Subscription Type</Label>
                      <ThemedSelect
                        value={form.subscriptionType}
                        onChange={(val) =>
                          setForm((p) => ({
                            ...p,
                            subscriptionType: val as "NEW" | "RENEWAL" | "UPGRADE",
                          }))
                        }
                        options={[
                          { value: "NEW", label: "New Subscription" },
                          { value: "RENEWAL", label: "Renewal" },
                          { value: "UPGRADE", label: "Upgrade" },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Billing Address</Label>
                      <Input
                        value={form.billingAddress}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, billingAddress: e.target.value }))
                        }
                        placeholder="Campus street address, city"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Buyer GSTIN (If registered)</Label>
                      <Input
                        value={form.buyerGstin}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, buyerGstin: e.target.value.toUpperCase() }))
                        }
                        placeholder="24AAAAA0000A1Z5"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div className="space-y-1.5">
                      <Label>State</Label>
                      <Input
                        value={form.billingState}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, billingState: e.target.value }))
                        }
                        placeholder="Gujarat"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>PIN Code</Label>
                      <Input
                        value={form.billingPinCode}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, billingPinCode: e.target.value }))
                        }
                        placeholder="380001"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>PO Number</Label>
                      <Input
                        value={form.poNumber}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, poNumber: e.target.value }))
                        }
                        placeholder="PO-2026-0128"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>PO Date</Label>
                      <Input
                        type="date"
                        value={form.poDate}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, poDate: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>Quotation Number</Label>
                      <Input
                        value={form.quotationNumber}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, quotationNumber: e.target.value }))
                        }
                        placeholder="QT-000043"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>SAC Code</Label>
                      <Input
                        value={form.sacCode}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, sacCode: e.target.value }))
                        }
                        placeholder="998314"
                      />
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium mt-6">
                      <input
                        type="checkbox"
                        checked={form.gstEnabled}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, gstEnabled: e.target.checked }))
                        }
                        className="size-4 accent-primary"
                      />
                      <span>Enable GST (Tax Invoice)</span>
                    </label>
                  </div>

                  {form.gstEnabled ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 rounded-lg border bg-background p-3">
                      <div className="space-y-1.5">
                        <Label>GST Rate (%)</Label>
                        <Input
                          type="number"
                          min={0}
                          max={28}
                          value={form.gstRatePercent}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              gstRatePercent: Number(e.target.value || 18),
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Supply Type</Label>
                        <ThemedSelect
                          value={form.supplyType}
                          onChange={(val) =>
                            setForm((p) => ({
                              ...p,
                              supplyType: val as "INTRA_STATE" | "INTER_STATE",
                            }))
                          }
                          options={[
                            { value: "INTRA_STATE", label: "Intra-state (CGST + SGST)" },
                            { value: "INTER_STATE", label: "Inter-state (IGST)" },
                          ]}
                        />
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium mt-6">
                        <input
                          type="checkbox"
                          checked={form.reverseCharge}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, reverseCharge: e.target.checked }))
                          }
                          className="size-4 accent-primary"
                        />
                        <span>Reverse Charge Applicable</span>
                      </label>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Verified TDS Deducted (₹)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={form.tdsAmountInr}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, tdsAmountInr: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>TDS Certificate Ref.</Label>
                      <Input
                        value={form.tdsCertificateRef}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, tdsCertificateRef: e.target.value }))
                        }
                        placeholder="e.g. Form 16A ref"
                      />
                    </div>
                  </div>
                </div>
              </details>

              <div className="flex items-center justify-end gap-3 border-t pt-5">
                <Link href="/super-admin/orders">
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
                      Create Order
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

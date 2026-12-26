"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  Building2,
  Check,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Badge } from "@/app/components/ui/badge";
import {
  getIncludedFeatureLabels,
  type PlanSnapshotData,
} from "@/app/lib/billingSchema";

interface ActivationPayload {
  isExistingCollege?: boolean;
  invite: {
    recipientEmail: string;
    expiresAt: string;
  };
  order: {
    orderSid: string;
    invoiceNumber: string;
    buyerName: string;
    buyerInstitution: string;
    buyerPhone: string;
    address: string;
    collegeCode: string;
    amountInr: number;
    termStartsAt: string | null;
    termEndsAt: string | null;
    appliedAt?: string | null;
    planSnapshot: PlanSnapshotData;
  };
}

function suggestCode(name: string) {
  return name
    .replace(/[^A-Za-z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .map((w) => w[0] || "")
    .join("")
    .toUpperCase()
    .slice(0, 8) || "COLL";
}

export function ActivateClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ActivationPayload | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    collegeName: "",
    collegeCode: "",
    officialEmail: "",
    phone: "",
    address: "",
    adminName: "",
    password: "",
    confirmPassword: "",
  });

  useEffect(() => {
    if (!token) {
      setError("Activation token is missing from the link.");
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const res = await fetch(`/api/activate?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Invalid or expired activation link.");
          return;
        }
        setPayload(data);
        setForm({
          collegeName: data.order.buyerInstitution || "",
          collegeCode:
            data.order.collegeCode ||
            suggestCode(data.order.buyerInstitution || ""),
          officialEmail: data.invite.recipientEmail || "",
          phone: data.order.buyerPhone || "",
          address: data.order.address || "",
          adminName: data.order.buyerName || "",
          password: "",
          confirmPassword: "",
        });
      } catch {
        setError("Could not verify activation link. Please try again.");
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          collegeName: form.collegeName,
          collegeCode: form.collegeCode,
          officialEmail: form.officialEmail,
          phone: form.phone,
          address: form.address,
          adminName: form.adminName,
          password: form.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not complete activation");
        return;
      }
      toast.success("Welcome to Mentora! Your college account is now active.");
      router.push(data.redirectTo || "/admin/dashboard");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          Verifying your activation link...
        </div>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
        <Card className="max-w-md w-full">
          <CardContent className="p-6 text-center space-y-4">
            <AlertCircle className="mx-auto size-10 text-destructive" />
            <h1 className="text-lg font-bold">Activation Link Unavailable</h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Link href="/login">
              <Button variant="outline" className="w-full">
                Go to Sign In
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const snap = payload.order.planSnapshot;
  const featureGroups = getIncludedFeatureLabels(snap);
  const included = [...featureGroups.mentora, ...featureGroups.ai].filter(
    (f) => f.included
  );

  return (
    <div className="min-h-screen bg-muted/30 px-4 py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <img
            src="/Mentora.png"
            alt="Mentora"
            className="h-9 w-auto object-contain"
          />
          <Badge variant="success" className="gap-1.5 px-3 py-1">
            <ShieldCheck className="size-3.5" />
            Payment Verified · {payload.order.invoiceNumber}
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
          {/* Plan Summary */}
          <Card className="h-fit">
            <CardHeader className="border-b pb-4">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Your Active Plan
              </div>
              <CardTitle className="text-xl">{snap.planName} Plan</CardTitle>
              <div className="text-sm text-muted-foreground">
                ₹{payload.order.amountInr.toLocaleString("en-IN")} /{" "}
                {snap.billingCycle === "Yearly" ? "year" : "month"}
              </div>
            </CardHeader>
            <CardContent className="space-y-4 p-5 text-sm">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Institutes</span>
                  <span className="font-semibold">
                    {snap.limits.maxInstitutes === -1 ? "Unlimited" : snap.limits.maxInstitutes}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Departments</span>
                  <span className="font-semibold">
                    {snap.limits.maxDepartments === -1 ? "Unlimited" : snap.limits.maxDepartments}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Students</span>
                  <span className="font-semibold">
                    {snap.limits.maxStudents === -1 ? "Unlimited" : snap.limits.maxStudents}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Mentors</span>
                  <span className="font-semibold">
                    {snap.limits.maxMentors === -1 ? "Unlimited" : snap.limits.maxMentors}
                  </span>
                </div>
              </div>

              <div className="border-t pt-3 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Included Modules ({included.length})
                </div>
                <div className="space-y-1.5">
                  {included.map((f) => (
                    <div key={f.key} className="flex items-center gap-2 text-xs">
                      <Check className="size-3.5 text-emerald-600 shrink-0" />
                      <span>{f.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Existing College: Confirm Reactivation / Plan Change (NO new admin setup!) */}
          {payload.isExistingCollege ? (
            <Card>
              <CardHeader className="border-b pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ShieldCheck className="size-5 text-emerald-600" />
                  Confirm Plan Activation for {payload.order.buyerInstitution}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Your existing college workspace, admin account, mentors, and student records will stay untouched.
                </p>
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                <div className="rounded-xl border border-border/70 bg-muted/20 p-4 text-sm space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">College</span>
                    <span className="font-semibold">{payload.order.buyerInstitution}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">New Plan</span>
                    <span className="font-semibold">
                      {snap.planName} ({snap.billingCycle})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Invoice</span>
                    <span className="font-mono font-semibold">{payload.order.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Admin Login Email</span>
                    <span className="font-medium">{payload.invite.recipientEmail}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setSubmitting(true);
                      try {
                        const res = await fetch("/api/activate", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ token }),
                        });
                        const data = await res.json();
                        if (!res.ok) {
                          toast.error(data.error || "Could not activate plan");
                          return;
                        }
                        toast.success(
                          "Plan activated on your existing workspace! Sign in with your existing admin account."
                        );
                        router.push(data.redirectTo || "/login");
                      } catch {
                        toast.error("Network error. Please try again.");
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="flex-1 h-11 font-semibold"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="mr-2 size-4 animate-spin" />
                        Activating Plan...
                      </>
                    ) : (
                      "Activate Plan & Go to Sign In"
                    )}
                  </Button>
                  <Link href="/login">
                    <Button type="button" variant="outline" className="h-11 w-full sm:w-auto">
                      Sign In Directly
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : (
          /* New College: Onboarding Form */
          <Card>
            <CardHeader className="border-b pb-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building2 className="size-5 text-primary" />
                Complete Your College Onboarding
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Verify your institution details and set your administrator password to launch your Mentora workspace.
              </p>
            </CardHeader>
            <CardContent className="p-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>College / Institution Name *</Label>
                    <Input
                      required
                      value={form.collegeName}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, collegeName: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>College Code *</Label>
                    <Input
                      required
                      value={form.collegeCode}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          collegeCode: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="e.g. XYZIT"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Official Admin Email *</Label>
                    <Input
                      type="email"
                      required
                      value={form.officialEmail}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, officialEmail: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Phone Number *</Label>
                    <Input
                      required
                      value={form.phone}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, phone: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Campus Address *</Label>
                  <Input
                    required
                    value={form.address}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, address: e.target.value }))
                    }
                    placeholder="City, State, PIN"
                  />
                </div>

                <div className="border-t pt-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label>Administrator Full Name *</Label>
                    <Input
                      required
                      value={form.adminName}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, adminName: e.target.value }))
                      }
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Create Password *</Label>
                      <Input
                        type="password"
                        required
                        minLength={8}
                        value={form.password}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, password: e.target.value }))
                        }
                        placeholder="Minimum 8 characters"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Confirm Password *</Label>
                      <Input
                        type="password"
                        required
                        minLength={8}
                        value={form.confirmPassword}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            confirmPassword: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 text-sm font-semibold"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Activating Your Workspace...
                    </>
                  ) : (
                    "Activate Mentora Account"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/app/components/ui/card";
import type { PlanInput } from "@/app/lib/planSchema";
import { PlanFormFields } from "../PlanFormFields";

const INITIAL_PLAN: PlanInput = {
  name: "",
  bestFor: "",
  priceLabel: "",
  yearlyPrice: "",
  originalPrice: "",
  billingPeriod: "Monthly",
  displayOrder: 0,
  ctaType: "DEMO",
  isPopular: false,
  isPublished: true,
  maxInstitutes: 1,
  maxDepartments: 1,
  maxStudents: 30,
  maxMentors: 10,
  aiVoiceCheckIn: false,
  aiFeedbackPolish: false,
  aiWhatsappUpdates: false,
  aiAdminChat: false,
  featCoreMentoring: true,
  featCsvImport: false,
  featMentorMapping: true,
  featAttendance: true,
  featEmailReminders: false,
  featPrintRecords: false,
  featReportsAnalytics: false,
  trialFeatures: "",
};

export function CreatePlanClient() {
  const router = useRouter();
  const [form, setForm] = useState<PlanInput>(INITIAL_PLAN);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.bestFor.trim() || !form.priceLabel.trim()) {
      toast.error("Please fill in Plan Name, Best For, and Price.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/super-admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to create plan.");
        return;
      }

      toast.success(`Plan "${form.name.trim()}" created successfully.`);
      router.push("/super-admin/subscriptions");
      router.refresh();
    } catch {
      toast.error("Network error while creating plan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/super-admin/subscriptions"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Back to Subscription Plans
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Create Subscription Plan
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure plan tiers, capacity limits, AI capabilities, and landing page CTA behavior.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="border-b border-border/50 pb-4">
            <CardTitle className="text-lg">Plan Configuration</CardTitle>
            <CardDescription>
              Published plans automatically appear in the Mentora landing page comparison table.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <PlanFormFields value={form} onChange={setForm} idPrefix="create-plan" />

            <div className="flex items-center justify-end gap-3 border-t border-border/60 pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/super-admin/subscriptions")}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="gap-2">
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving Plan...
                  </>
                ) : (
                  <>
                    <Save className="size-4" />
                    Save & Publish Plan
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}

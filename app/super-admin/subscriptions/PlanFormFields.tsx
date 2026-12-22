"use client";

import React from "react";
import { Sparkles, Layers, ShieldCheck, FlaskConical } from "lucide-react";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import {
  AI_FEATURE_OPTIONS,
  MENTORA_FEATURE_OPTIONS,
  formatNumericRupee,
  getYearlyPricing,
  type PlanInput,
} from "@/app/lib/planSchema";

interface PlanFormFieldsProps {
  value: PlanInput;
  onChange: (next: PlanInput) => void;
  idPrefix?: string;
}

const CTA_OPTIONS = [
  { value: "DEMO", label: "Book a Demo" },
  { value: "TRY_FREE", label: "Try Free" },
];

function RequiredStar() {
  return (
    <span className="ml-0.5 font-semibold text-red-600" aria-hidden="true">
      *
    </span>
  );
}

export function PlanFormFields({
  value,
  onChange,
  idPrefix = "plan",
}: PlanFormFieldsProps) {
  const update = <K extends keyof PlanInput>(key: K, fieldValue: PlanInput[K]) => {
    onChange({ ...value, [key]: fieldValue });
  };

  const yearlyPreview = getYearlyPricing(
    value.priceLabel || "0",
    value.yearlyPrice,
    value.originalPrice
  );

  return (
    <div className="space-y-6">
      {/* Core Plan Details */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Layers className="size-3.5 text-primary" />
          <span>Plan Identity & Pricing</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-name`}>
              Plan Name <RequiredStar />
            </Label>
            <Input
              id={`${idPrefix}-name`}
              placeholder="e.g. Starter, Campus Pro, University"
              value={value.name}
              onChange={(e) => update("name", e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-best-for`}>
              Best For (Purpose) <RequiredStar />
            </Label>
            <Input
              id={`${idPrefix}-best-for`}
              placeholder="e.g. Single department pilot & evaluation"
              value={value.bestFor}
              onChange={(e) => update("bestFor", e.target.value)}
              required
            />
          </div>



          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-price`}>
              Monthly Price (₹) <RequiredStar />
            </Label>
            <div className="flex items-center">
              <span className="inline-flex h-10 items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm font-semibold text-muted-foreground">
                ₹
              </span>
              <Input
                id={`${idPrefix}-price`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="e.g. 1000 or 0"
                value={value.priceLabel}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^0-9]/g, "");
                  update("priceLabel", digitsOnly);
                }}
                className="rounded-l-none"
                required
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Monthly view:{" "}
              <span className="font-semibold text-foreground">
                {formatNumericRupee(value.priceLabel || "0")}/month
              </span>
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-yearly-price`}>
              Yearly Offer Price (Optional, ₹)
            </Label>
            <div className="flex items-center">
              <span className="inline-flex h-10 items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm font-semibold text-muted-foreground">
                ₹
              </span>
              <Input
                id={`${idPrefix}-yearly-price`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="e.g. 11000 (auto 12× monthly if blank)"
                value={value.yearlyPrice ?? ""}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^0-9]/g, "");
                  update("yearlyPrice", digitsOnly);
                }}
                className="rounded-l-none"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Yearly view:{" "}
              {yearlyPreview.crossedAmount > 0 && (
                <span className="mr-1.5 line-through text-muted-foreground">
                  ₹{yearlyPreview.crossedAmount.toLocaleString("en-IN")}
                </span>
              )}
              <span className="font-semibold text-foreground">
                ₹{yearlyPreview.yearlyAmount.toLocaleString("en-IN")}/year
              </span>
              {yearlyPreview.savings > 0 && (
                <span className="ml-1.5 font-medium text-emerald-700">
                  (Save ₹{yearlyPreview.savings.toLocaleString("en-IN")})
                </span>
              )}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-original-price`}>
              Custom Crossed Yearly Price (Optional, ₹)
            </Label>
            <div className="flex items-center">
              <span className="inline-flex h-10 items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm font-semibold text-muted-foreground">
                ₹
              </span>
              <Input
                id={`${idPrefix}-original-price`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="Auto 12× monthly if blank"
                value={value.originalPrice ?? ""}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^0-9]/g, "");
                  update("originalPrice", digitsOnly);
                }}
                className="rounded-l-none"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Leave blank to auto-cross 12× monthly when yearly offer is lower.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-cta`}>
              Landing Page Button<RequiredStar />
            </Label>
            <ThemedSelect
              id={`${idPrefix}-cta`}
              value={value.ctaType}
              onChange={(val) =>
                update("ctaType", val === "TRY_FREE" ? "TRY_FREE" : "DEMO")
              }
              options={CTA_OPTIONS}
              placeholder="Select button action..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-order`}>Display Order</Label>
            <Input
              id={`${idPrefix}-order`}
              type="number"
              min={0}
              max={999}
              value={value.displayOrder}
              onChange={(e) =>
                update("displayOrder", Number(e.target.value) || 0)
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-1">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={value.isPublished}
              onChange={(e) => update("isPublished", e.target.checked)}
              className="size-4 rounded border-border accent-primary"
            />
            <span>Publish on Landing Page</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={value.isPopular}
              onChange={(e) => update("isPopular", e.target.checked)}
              className="size-4 rounded border-border accent-primary"
            />
            <span>Highlight as Most Popular</span>
          </label>
        </div>
      </div>

      {/* Resource Limits */}
      <div className="space-y-3 border-t border-border/60 pt-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" />
            <span>Institutional Capacity Limits</span>
          </div>
          <span className="text-xs text-muted-foreground">
            Use <code className="rounded bg-muted px-1 py-0.5 font-mono">-1</code> for Unlimited
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-institutes`}>
              Institutes <RequiredStar />
            </Label>
            <Input
              id={`${idPrefix}-institutes`}
              type="number"
              min={-1}
              value={value.maxInstitutes}
              onChange={(e) =>
                update("maxInstitutes", Number(e.target.value))
              }
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-departments`}>
              Departments <RequiredStar />
            </Label>
            <Input
              id={`${idPrefix}-departments`}
              type="number"
              min={-1}
              value={value.maxDepartments}
              onChange={(e) =>
                update("maxDepartments", Number(e.target.value))
              }
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-students`}>
              Students <RequiredStar />
            </Label>
            <Input
              id={`${idPrefix}-students`}
              type="number"
              min={-1}
              value={value.maxStudents}
              onChange={(e) => update("maxStudents", Number(e.target.value))}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-mentors`}>
              Mentors <RequiredStar />
            </Label>
            <Input
              id={`${idPrefix}-mentors`}
              type="number"
              min={-1}
              value={value.maxMentors}
              onChange={(e) => update("maxMentors", Number(e.target.value))}
              required
            />
          </div>
        </div>
      </div>

      {/* AI Features */}
      <div className="space-y-3 border-t border-border/60 pt-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" />
          <span>AI Features Included</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {AI_FEATURE_OPTIONS.map((feat) => {
            const checked = Boolean(value[feat.key]);
            return (
              <label
                key={feat.key}
                htmlFor={`${idPrefix}-${feat.key}`}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${checked
                  ? "border-primary/40 bg-primary/5"
                  : "border-border/70 bg-background hover:bg-muted/30"
                  }`}
              >
                <input
                  id={`${idPrefix}-${feat.key}`}
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => update(feat.key, e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 rounded border-border accent-primary"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    {feat.label}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {feat.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Mentora Platform Features */}
      <div className="space-y-3 border-t border-border/60 pt-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Layers className="size-3.5 text-primary" />
          <span>Mentora Platform Features</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {MENTORA_FEATURE_OPTIONS.map((feat) => {
            const checked = Boolean(value[feat.key]);
            return (
              <label
                key={feat.key}
                htmlFor={`${idPrefix}-${feat.key}`}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${checked
                  ? "border-primary/40 bg-primary/5"
                  : "border-border/70 bg-background hover:bg-muted/30"
                  }`}
              >
                <input
                  id={`${idPrefix}-${feat.key}`}
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => update(feat.key, e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 rounded border-border accent-primary"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    {feat.label}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {feat.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Trial / Try-Out Features */}
      <div className="space-y-2 border-t border-border/60 pt-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <FlaskConical className="size-3.5 text-primary" />
          <span>Trial / Try-Out Features (Optional)</span>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-trial-features`}>
            Features institutions can try in this plan
          </Label>
          <Input
            id={`${idPrefix}-trial-features`}
            placeholder="e.g. CSV Import, Print Records, AI Voice Check-In Preview"
            value={value.trialFeatures ?? ""}
            onChange={(e) => update("trialFeatures", e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Shown on the pricing comparison table when specified (e.g. CSV Import, Print Records).
          </p>
        </div>
      </div>
    </div>
  );
}

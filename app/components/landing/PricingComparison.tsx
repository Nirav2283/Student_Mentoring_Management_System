"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Sparkles, X } from "lucide-react";
import {
  AI_FEATURE_OPTIONS,
  MENTORA_FEATURE_OPTIONS,
  formatNumericRupee,
  formatPlanLimit,
  getYearlyPricing,
  type SubscriptionPlanDTO,
} from "@/app/lib/planSchema";

interface PricingComparisonProps {
  plans: SubscriptionPlanDTO[];
}

const BILLING_TABS: Array<{ id: "Monthly" | "Yearly"; label: string }> = [
  { id: "Monthly", label: "Monthly" },
  { id: "Yearly", label: "Yearly" },
];

const LIMIT_ROWS: Array<{
  label: string;
  render: (plan: SubscriptionPlanDTO) => string;
}> = [
  {
    label: "Institutes",
    render: (p) => formatPlanLimit(p.MaxInstitutes, "Institute", "Institutes"),
  },
  {
    label: "Departments",
    render: (p) =>
      formatPlanLimit(p.MaxDepartments, "Department", "Departments"),
  },
  {
    label: "Students",
    render: (p) => formatPlanLimit(p.MaxStudents, "Student", "Students"),
  },
  {
    label: "Mentors",
    render: (p) => formatPlanLimit(p.MaxMentors, "Mentor", "Mentors"),
  },
];

function StatusMark({
  enabled,
  size = "md",
}: {
  enabled: boolean;
  size?: "sm" | "md";
}) {
  const boxSize = size === "sm" ? "size-5" : "size-6";
  const iconSize = size === "sm" ? "size-3" : "size-3.5";

  if (enabled) {
    return (
      <span
        className={`inline-flex shrink-0 ${boxSize} items-center justify-center rounded-full text-white shadow-xs`}
        style={{ backgroundColor: "#16a34a" }}
        aria-label="Included"
      >
        <Check className={`${iconSize} stroke-[2.75]`} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 ${boxSize} items-center justify-center rounded-full text-white shadow-xs`}
      style={{ backgroundColor: "#ef4444" }}
      aria-label="Not included"
    >
      <X className={`${iconSize} stroke-[2.75]`} aria-hidden="true" />
    </span>
  );
}

function PlanCtaButton({ plan }: { plan: SubscriptionPlanDTO }) {
  const className = plan.IsPopular
    ? "m-btn-primary inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-transform hover:-translate-y-0.5"
    : "m-btn-secondary inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors";

  if (plan.CtaType === "TRY_FREE") {
    return (
      <Link href="/register" className={className}>
        Try Free
      </Link>
    );
  }
  return (
    <a
      href="#book-demo"
      onClick={() => {
        window.dispatchEvent(
          new CustomEvent("mentora:select-demo-plan", {
            detail: { planName: plan.Name },
          })
        );
      }}
      className={className}
    >
      Book a Demo
    </a>
  );
}

function PlanPriceDisplay({
  plan,
  billingView,
}: {
  plan: SubscriptionPlanDTO;
  billingView: "Monthly" | "Yearly";
}) {
  if (billingView === "Monthly") {
    return (
      <div className="mt-3 flex items-baseline justify-center gap-0.5">
        <span
          className="m-tabular text-3xl font-bold tracking-tight lg:text-4xl"
          style={{ color: "var(--m-ink)" }}
        >
          {formatNumericRupee(plan.PriceLabel)}
        </span>
        <span
          className="text-sm font-medium"
          style={{ color: "var(--m-muted)" }}
        >
          /month
        </span>
      </div>
    );
  }

  const { yearlyAmount, crossedAmount, savings } = getYearlyPricing(
    plan.PriceLabel,
    plan.YearlyPrice,
    plan.OriginalPrice
  );

  return (
    <div className="mt-3 flex flex-col items-center">
      <div className="flex flex-wrap items-baseline justify-center gap-1.5">
        {crossedAmount > 0 && crossedAmount !== yearlyAmount && (
          <span
            className="m-tabular text-base font-medium line-through"
            style={{ color: "var(--m-muted)" }}
          >
            ₹{crossedAmount.toLocaleString("en-IN")}
          </span>
        )}
        <div className="flex items-baseline gap-0.5">
          <span
            className="m-tabular text-3xl font-bold tracking-tight lg:text-4xl"
            style={{ color: "var(--m-ink)" }}
          >
            ₹{yearlyAmount.toLocaleString("en-IN")}
          </span>
          <span
            className="text-sm font-medium"
            style={{ color: "var(--m-muted)" }}
          >
            /year
          </span>
        </div>
      </div>

      {savings > 0 && (
        <span
          className="mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
          style={{
            backgroundColor: "color-mix(in oklch, #16a34a 12%, transparent)",
            color: "#15803d",
          }}
        >
          Save ₹{savings.toLocaleString("en-IN")}
        </span>
      )}
    </div>
  );
}

export function PricingComparison({ plans }: PricingComparisonProps) {
  const [billingView, setBillingView] = useState<"Monthly" | "Yearly">(
    "Monthly"
  );

  if (!plans || plans.length === 0) {
    return null;
  }

  const visiblePlans = plans;

  const hasAnyTrialFeatures = visiblePlans.some(
    (p) => p.TrialFeatures && p.TrialFeatures.trim().length > 0
  );

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="mx-auto max-w-[1320px] px-5 py-16 sm:px-8 sm:py-24 lg:py-28"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p
            className="text-xs font-semibold uppercase tracking-[0.14em]"
            style={{ color: "var(--m-muted)" }}
          >
            Plans &amp; Institutional Licensing
          </p>
          <h2
            id="pricing-heading"
            className="mt-3 text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl"
            style={{ color: "var(--m-ink)" }}
          >
            Transparent plans built for campuses of every size
          </h2>
          <p
            className="mt-4 text-base leading-relaxed sm:text-[17px]"
            style={{ color: "var(--m-ink-2)" }}
          >
            Compare institutional capacity, AI mentoring tools, and core
            platform capabilities side by side.
          </p>
        </div>

        {/* Billing Period Chip Toggle (Monthly default) */}
        <div
          role="tablist"
          aria-label="Billing period filter"
          className="flex flex-wrap gap-2 self-start lg:self-auto"
        >
          {BILLING_TABS.map((tab) => {
            const selected = tab.id === billingView;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setBillingView(tab.id)}
                className="cursor-pointer whitespace-nowrap rounded-[6px] border px-4 py-2 text-sm font-medium transition-colors"
                style={
                  selected
                    ? {
                        backgroundColor: "var(--m-accent)",
                        borderColor: "var(--m-accent)",
                        color: "var(--m-accent-ink)",
                      }
                    : {
                        backgroundColor: "var(--m-sheet)",
                        borderColor: "var(--m-rule-strong)",
                        color: "var(--m-ink-2)",
                      }
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile View: Stacked Responsive Plan Cards */}
      <div className="mt-10 grid grid-cols-1 gap-6 md:hidden">
            {visiblePlans.map((plan) => (
              <article
                key={plan.PlanSID}
                className="m-sheet overflow-hidden rounded-2xl border"
                style={{
                  borderColor: plan.IsPopular ? "#16a34a" : "var(--m-rule)",
                  backgroundColor: "var(--m-sheet)",
                }}
              >
                {plan.IsPopular && (
                  <div
                    className="py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.14em]"
                    style={{
                      backgroundColor: "#16a34a",
                      color: "#ffffff",
                    }}
                  >
                    Most Popular
                  </div>
                )}

                <div
                  className="border-b p-5 text-center"
                  style={{
                    borderColor: "var(--m-rule)",
                    backgroundColor: plan.IsPopular
                      ? "color-mix(in oklch, var(--m-accent) 6%, var(--m-sheet))"
                      : "var(--m-sheet)",
                  }}
                >
                  <div
                    className="text-lg font-semibold"
                    style={{ color: "var(--m-ink)" }}
                  >
                    {plan.Name}
                  </div>

                  <PlanPriceDisplay plan={plan} billingView={billingView} />

                  <p
                    className="mx-auto mt-3 max-w-xs text-sm leading-relaxed"
                    style={{ color: "var(--m-ink-2)" }}
                  >
                    {plan.BestFor}
                  </p>

                  <div className="mt-5">
                    <PlanCtaButton plan={plan} />
                  </div>
                </div>

                <div className="space-y-5 p-5">
                  {/* Capacity Limits 2x2 Grid */}
                  <div>
                    <p
                      className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em]"
                      style={{ color: "var(--m-muted)" }}
                    >
                      Capacity Limits
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {LIMIT_ROWS.map((row) => (
                        <div
                          key={`${plan.PlanSID}-mobile-${row.label}`}
                          className="rounded-xl border px-3 py-2.5"
                          style={{
                            borderColor: "var(--m-rule)",
                            backgroundColor: "var(--m-paper)",
                          }}
                        >
                          <div
                            className="text-[11px] font-medium"
                            style={{ color: "var(--m-muted)" }}
                          >
                            {row.label}
                          </div>
                          <div
                            className="m-tabular mt-0.5 text-sm font-semibold"
                            style={{ color: "var(--m-ink)" }}
                          >
                            {row.render(plan)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* AI Capabilities */}
                  <div>
                    <p
                      className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em]"
                      style={{ color: "var(--m-muted)" }}
                    >
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      AI Mentoring Capabilities
                    </p>
                    <ul className="space-y-2.5">
                      {AI_FEATURE_OPTIONS.map((feat) => {
                        const enabled = Boolean(plan[feat.dbKey]);
                        return (
                          <li
                            key={`${plan.PlanSID}-mobile-${feat.dbKey}`}
                            className="flex items-center gap-2.5 text-sm"
                            style={{
                              color: enabled ? "var(--m-ink)" : "var(--m-muted)",
                            }}
                          >
                            <StatusMark enabled={enabled} size="sm" />
                            <span>{feat.label}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Core Platform Features */}
                  <div>
                    <p
                      className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em]"
                      style={{ color: "var(--m-muted)" }}
                    >
                      Core Platform Features
                    </p>
                    <ul className="space-y-2.5">
                      {MENTORA_FEATURE_OPTIONS.map((feat) => {
                        const enabled = Boolean(plan[feat.dbKey]);
                        return (
                          <li
                            key={`${plan.PlanSID}-mobile-${feat.dbKey}`}
                            className="flex items-center gap-2.5 text-sm"
                            style={{
                              color: enabled ? "var(--m-ink)" : "var(--m-muted)",
                            }}
                          >
                            <StatusMark enabled={enabled} size="sm" />
                            <span>{feat.label}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Try-Out Access */}
                  {plan.TrialFeatures?.trim() && (
                    <div
                      className="rounded-xl border px-3.5 py-2.5"
                      style={{
                        borderColor: "var(--m-rule)",
                        backgroundColor: "var(--m-paper)",
                      }}
                    >
                      <div
                        className="text-[11px] font-bold uppercase tracking-[0.1em]"
                        style={{ color: "var(--m-muted)" }}
                      >
                        Try-Out Access
                      </div>
                      <div
                        className="mt-1 text-xs font-medium leading-relaxed"
                        style={{ color: "var(--m-ink-2)" }}
                      >
                        {plan.TrialFeatures}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Tablet & Desktop View: Side-by-Side Comparison Matrix */}
          <div className="mt-12 hidden md:block">
            <div
              className="m-sheet overflow-x-auto rounded-2xl border"
              style={{
                backgroundColor: "var(--m-sheet)",
                borderColor: "var(--m-rule)",
              }}
            >
              <table className="w-full min-w-[720px] border-collapse text-left">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="sticky left-0 z-10 w-[230px] lg:w-[260px] border-b border-r p-6 align-bottom"
                      style={{
                        borderColor: "var(--m-rule)",
                        backgroundColor: "var(--m-paper)",
                      }}
                    >
                      <span
                        className="text-xs font-semibold uppercase tracking-[0.12em]"
                        style={{ color: "var(--m-muted)" }}
                      >
                        Compare Features
                      </span>
                    </th>

                    {visiblePlans.map((plan) => (
                      <th
                        key={plan.PlanSID}
                        scope="col"
                        className="relative min-w-[190px] border-b border-r last:border-r-0 p-5 lg:p-6 text-center align-top"
                        style={{
                          borderColor: "var(--m-rule)",
                          backgroundColor: plan.IsPopular
                            ? "color-mix(in oklch, var(--m-accent) 6%, var(--m-sheet))"
                            : "var(--m-sheet)",
                        }}
                      >
                        {plan.IsPopular && (
                          <div
                            className="absolute inset-x-0 top-0 py-1 text-center text-[11px] font-bold uppercase tracking-[0.14em]"
                            style={{
                              backgroundColor: "#16a34a",
                              color: "#ffffff",
                            }}
                          >
                            Most Popular
                          </div>
                        )}

                        <div className={plan.IsPopular ? "pt-4" : ""}>
                          <div
                            className="text-base font-semibold"
                            style={{ color: "var(--m-ink)" }}
                          >
                            {plan.Name}
                          </div>

                          <PlanPriceDisplay plan={plan} billingView={billingView} />

                          <p
                            className="mx-auto mt-3 min-h-[38px] max-w-[210px] text-xs font-normal leading-relaxed"
                            style={{ color: "var(--m-ink-2)" }}
                          >
                            {plan.BestFor}
                          </p>

                          <div className="mt-4">
                            <PlanCtaButton plan={plan} />
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {/* Capacity Limits */}
                  {LIMIT_ROWS.map((row) => (
                    <tr
                      key={row.label}
                      className="border-b"
                      style={{ borderColor: "var(--m-rule)" }}
                    >
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r px-6 py-4 text-sm font-medium"
                        style={{
                          borderColor: "var(--m-rule)",
                          color: "var(--m-ink)",
                          backgroundColor: "var(--m-paper)",
                        }}
                      >
                        {row.label}
                      </th>
                      {visiblePlans.map((plan) => (
                        <td
                          key={`${plan.PlanSID}-${row.label}`}
                          className="m-tabular border-r last:border-r-0 px-6 py-4 text-center text-sm font-semibold"
                          style={{
                            borderColor: "var(--m-rule)",
                            color: "var(--m-ink)",
                          }}
                        >
                          {row.render(plan)}
                        </td>
                      ))}
                    </tr>
                  ))}

                  {/* AI Features Section Header */}
                  <tr
                    className="border-b"
                    style={{
                      borderColor: "var(--m-rule)",
                      backgroundColor: "var(--m-desk)",
                    }}
                  >
                    <td
                      colSpan={visiblePlans.length + 1}
                      className="px-6 py-2.5 text-xs font-bold uppercase tracking-[0.12em]"
                      style={{ color: "var(--m-ink-2)" }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="size-3.5" aria-hidden="true" />
                        AI Mentoring Capabilities
                      </span>
                    </td>
                  </tr>

                  {AI_FEATURE_OPTIONS.map((feat) => (
                    <tr
                      key={feat.dbKey}
                      className="border-b"
                      style={{ borderColor: "var(--m-rule)" }}
                    >
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r px-6 py-4 text-sm font-medium"
                        style={{
                          borderColor: "var(--m-rule)",
                          color: "var(--m-ink)",
                          backgroundColor: "var(--m-paper)",
                        }}
                      >
                        {feat.label}
                      </th>
                      {visiblePlans.map((plan) => (
                        <td
                          key={`${plan.PlanSID}-${feat.dbKey}`}
                          className="border-r last:border-r-0 px-6 py-4 text-center"
                          style={{ borderColor: "var(--m-rule)" }}
                        >
                          <StatusMark enabled={Boolean(plan[feat.dbKey])} />
                        </td>
                      ))}
                    </tr>
                  ))}

                  {/* Platform Features Section Header */}
                  <tr
                    className="border-b"
                    style={{
                      borderColor: "var(--m-rule)",
                      backgroundColor: "var(--m-desk)",
                    }}
                  >
                    <td
                      colSpan={visiblePlans.length + 1}
                      className="px-6 py-2.5 text-xs font-bold uppercase tracking-[0.12em]"
                      style={{ color: "var(--m-ink-2)" }}
                    >
                      Core Platform Features
                    </td>
                  </tr>

                  {MENTORA_FEATURE_OPTIONS.map((feat) => (
                    <tr
                      key={feat.dbKey}
                      className="border-b last:border-b-0"
                      style={{ borderColor: "var(--m-rule)" }}
                    >
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r px-6 py-4 text-sm font-medium"
                        style={{
                          borderColor: "var(--m-rule)",
                          color: "var(--m-ink)",
                          backgroundColor: "var(--m-paper)",
                        }}
                      >
                        {feat.label}
                      </th>
                      {visiblePlans.map((plan) => (
                        <td
                          key={`${plan.PlanSID}-${feat.dbKey}`}
                          className="border-r last:border-r-0 px-6 py-4 text-center"
                          style={{ borderColor: "var(--m-rule)" }}
                        >
                          <StatusMark enabled={Boolean(plan[feat.dbKey])} />
                        </td>
                      ))}
                    </tr>
                  ))}

                  {/* Optional Try-Out Features Row */}
                  {hasAnyTrialFeatures && (
                    <tr
                      className="border-t"
                      style={{ borderColor: "var(--m-rule)" }}
                    >
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r px-6 py-4 text-sm font-medium"
                        style={{
                          borderColor: "var(--m-rule)",
                          color: "var(--m-ink)",
                          backgroundColor: "var(--m-paper)",
                        }}
                      >
                        Try-Out Access
                      </th>
                      {visiblePlans.map((plan) => (
                        <td
                          key={`${plan.PlanSID}-trial`}
                          className="border-r last:border-r-0 px-6 py-4 text-center text-xs font-medium"
                          style={{
                            borderColor: "var(--m-rule)",
                            color: "var(--m-ink-2)",
                          }}
                        >
                          {plan.TrialFeatures?.trim() ? plan.TrialFeatures : "—"}
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
    </section>
  );
}

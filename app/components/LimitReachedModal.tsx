"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CreditCard, Lock, UserPlus, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Card, CardContent } from "@/app/components/ui/card";

export function LimitReachedModal({
  open,
  onClose,
  title,
  message,
  current,
  limit,
  attemptedAdd,
  planName,
  showUpgradeButton = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  message: string;
  current?: number;
  limit?: number;
  attemptedAdd?: number;
  planName?: string | null;
  showUpgradeButton?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalAfter =
    current !== undefined && attemptedAdd !== undefined
      ? current + attemptedAdd
      : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="limit-modal-title"
    >
      <div
        className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border bg-card px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" />
            </div>
            <div>
              <h2
                id="limit-modal-title"
                className="text-base font-bold text-foreground"
              >
                {title}
              </h2>
              {planName ? (
                <p className="text-xs text-muted-foreground">
                  Current Plan: <span className="font-semibold text-foreground">{planName}</span>
                </p>
              ) : (
                <p className="text-xs text-destructive font-medium">
                  No Active Plan
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-sm text-foreground">
          <p className="leading-relaxed text-muted-foreground">{message}</p>

          {current !== undefined && limit !== undefined && limit >= 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-border bg-muted/40 p-3.5 text-center">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Current
                </p>
                <p className="text-lg font-extrabold text-foreground">
                  {current.toLocaleString("en-IN")}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Plan Limit
                </p>
                <p className="text-lg font-extrabold text-foreground">
                  {limit.toLocaleString("en-IN")}
                </p>
              </div>
              {totalAfter !== undefined && (
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-destructive">
                    After Adding
                  </p>
                  <p className="text-lg font-extrabold text-destructive">
                    {totalAfter.toLocaleString("en-IN")}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/20 px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          {showUpgradeButton && (
            <Link href="/admin/subscription" onClick={onClose}>
              <Button type="button" className="gap-2">
                <CreditCard className="size-4" />
                View Plan &amp; Upgrade
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Add button used on Server Component pages (e.g. Student List / Mentor List).
 * When the limit is reached, visually locks the button and opens an error popup
 * instead of navigating to the add form.
 */
export function GuardedAddButton({
  href,
  label,
  blocked,
  modalTitle,
  modalMessage,
  current,
  limit,
  planName,
}: {
  href: string;
  label: string;
  blocked: boolean;
  modalTitle: string;
  modalMessage: string;
  current: number;
  limit: number;
  planName: string | null;
}) {
  const [open, setOpen] = useState(false);

  if (!blocked) {
    return (
      <Link href={href}>
        <Button className="gap-2">
          <UserPlus className="size-4" />
          {label}
        </Button>
      </Link>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="gap-2 border-destructive/40 bg-destructive/5 text-destructive hover:bg-destructive/10 hover:text-destructive cursor-not-allowed"
        title={modalMessage}
      >
        <Lock className="size-4" />
        {label}
      </Button>
      <LimitReachedModal
        open={open}
        onClose={() => setOpen(false)}
        title={modalTitle}
        message={modalMessage}
        current={current}
        limit={limit}
        attemptedAdd={1}
        planName={planName}
      />
    </>
  );
}

/**
 * Friendly page-level lock notice when a user visits a disabled module URL directly.
 */
export function FeatureLockedNotice({
  featureName,
  planName,
  hasActivePlan,
  showUpgradeLink = true,
}: {
  featureName: string;
  planName: string | null;
  hasActivePlan: boolean;
  showUpgradeLink?: boolean;
}) {
  return (
    <Card className="mx-auto max-w-xl my-10">
      <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600">
          <Lock className="size-7" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">
            {featureName} Not Available
          </h2>
          <p className="text-sm text-muted-foreground max-w-md">
            {hasActivePlan
              ? `This module is not included in your college's ${planName || "current"} plan. Contact your administrator or upgrade your plan to unlock it.`
              : `Your college currently has no active subscription plan. Please activate or renew a plan to unlock ${featureName}.`}
          </p>
        </div>
        {showUpgradeLink && (
          <Link href="/admin/subscription">
            <Button className="gap-2">
              <CreditCard className="size-4" />
              View Plan &amp; Billing
            </Button>
          </Link>
        )}
      </CardContent>
    </Card>
  );
}

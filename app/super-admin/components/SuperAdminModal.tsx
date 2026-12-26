"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "@/app/components/ui/button";

interface SuperAdminModalProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  badge?: React.ReactNode;
  description?: React.ReactNode;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  busy?: boolean;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}

export function SuperAdminModal({
  open,
  onClose,
  title,
  badge,
  description,
  headerActions,
  footer,
  maxWidthClass = "max-w-2xl",
  busy = false,
  onSubmit,
  children,
}: SuperAdminModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const innerContent = (
    <>
      <div className="overflow-y-auto p-6 flex-1">{children}</div>
      {footer ? (
        <div className="print:hidden flex items-center justify-end gap-2 border-t px-6 py-4 bg-card shrink-0">
          {footer}
        </div>
      ) : null}
    </>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-2xl border bg-background shadow-2xl overflow-hidden flex flex-col max-h-[88vh]`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="print:hidden flex items-start justify-between gap-4 border-b px-6 py-4 bg-card shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-foreground">{title}</h2>
              {badge}
            </div>
            {description ? (
              <p className="text-xs text-muted-foreground mt-0.5">
                {description}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              onClick={onClose}
              aria-label="Close"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        {onSubmit ? (
          <form
            onSubmit={onSubmit}
            className="flex flex-col flex-1 overflow-hidden"
          >
            {innerContent}
          </form>
        ) : (
          <div className="flex flex-col flex-1 overflow-hidden">
            {innerContent}
          </div>
        )}
      </div>
    </div>
  );
}

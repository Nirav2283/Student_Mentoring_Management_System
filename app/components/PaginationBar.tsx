"use client";

import React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { ThemedSelect } from "@/app/components/ui/themed-select";

export const ALLOWED_PAGE_SIZES = [5, 10, 15, 20, 30] as const;

interface PaginationBarProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  itemLabel?: string;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

export function PaginationBar({
  currentPage,
  totalItems,
  pageSize = 10,
  itemLabel = "items",
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  if (totalItems === 0) return null;

  const goToPage = (page: number) => {
    const target = Math.min(Math.max(1, page), totalPages);
    if (target === safePage) return;

    if (onPageChange) {
      onPageChange(target);
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    if (target <= 1) {
      params.delete("page");
    } else {
      params.set("page", String(target));
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handlePageSizeSelect = (nextSize: number) => {
    if (onPageSizeChange) {
      onPageSizeChange(nextSize);
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    if (nextSize === 10) {
      params.delete("pageSize");
    } else {
      params.set("pageSize", String(nextSize));
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  // Build compact page number list with ellipsis
  const pages: Array<number | "ellipsis"> = [];
  for (let p = 1; p <= totalPages; p++) {
    if (
      p === 1 ||
      p === totalPages ||
      (p >= safePage - 1 && p <= safePage + 1)
    ) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== "ellipsis") {
      pages.push("ellipsis");
    }
  }

  return (
    <div className="px-6 py-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground font-medium">
        Showing <span className="font-bold text-foreground">{startItem}</span> to{" "}
        <span className="font-bold text-foreground">{endItem}</span> of{" "}
        <span className="font-bold text-foreground">{totalItems}</span>{" "}
        {itemLabel}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
          <span>Rows:</span>
          <div className="w-20">
            <ThemedSelect
              ariaLabel="Records per page"
              value={String(pageSize)}
              onChange={(val) => handlePageSizeSelect(Number(val))}
              triggerClassName="h-8 py-1 px-2 text-xs font-bold"
              menuClassName="min-w-[80px]"
              options={ALLOWED_PAGE_SIZES.map((size) => ({
                value: String(size),
                label: String(size),
              }))}
            />
          </div>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              disabled={safePage <= 1}
              onClick={() => goToPage(safePage - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" />
            </Button>

            {pages.map((item, idx) =>
              item === "ellipsis" ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-2 text-xs text-muted-foreground"
                >
                  ...
                </span>
              ) : (
                <Button
                  key={item}
                  type="button"
                  variant={item === safePage ? "default" : "outline"}
                  size="sm"
                  className="h-8 min-w-8 px-2.5 text-xs font-bold"
                  onClick={() => goToPage(item)}
                >
                  {item}
                </Button>
              )
            )}

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              disabled={safePage >= totalPages}
              onClick={() => goToPage(safePage + 1)}
              aria-label="Next page"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

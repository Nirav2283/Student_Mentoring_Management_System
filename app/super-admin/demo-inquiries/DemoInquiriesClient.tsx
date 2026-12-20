"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Mail,
  MessageSquareText,
  Phone,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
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
import { trackedFetch } from "@/app/lib/trackedFetch";

export type InquiryStatus = "NEW" | "CONTACTED" | "CLOSED";

export interface DemoInquiryRow {
  DemoInquirySID: string;
  Name: string;
  Role: string;
  Institution: string;
  Email: string;
  MobileNo: string | null;
  Message: string | null;
  Status: InquiryStatus;
  CreatedAt: string;
}

const STATUS_BADGE: Record<
  InquiryStatus,
  { label: string; className: string }
> = {
  NEW: {
    label: "New",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  CONTACTED: {
    label: "Contacted",
    className: "bg-sky-100 text-sky-900 border-sky-200",
  },
  CLOSED: {
    label: "Closed",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DemoInquiriesClient({
  initialInquiries,
}: {
  initialInquiries: DemoInquiryRow[];
}) {
  const router = useRouter();
  const [inquiries, setInquiries] = useState<DemoInquiryRow[]>(initialInquiries);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | InquiryStatus>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [busySid, setBusySid] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c = { total: inquiries.length, NEW: 0, CONTACTED: 0, CLOSED: 0 };
    for (const row of inquiries) {
      c[row.Status] += 1;
    }
    return c;
  }, [inquiries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((row) => {
      if (statusFilter !== "ALL" && row.Status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.Name.toLowerCase().includes(q) ||
        row.Institution.toLowerCase().includes(q) ||
        row.Email.toLowerCase().includes(q) ||
        row.Role.toLowerCase().includes(q) ||
        (row.MobileNo ?? "").toLowerCase().includes(q) ||
        (row.Message ?? "").toLowerCase().includes(q)
      );
    });
  }, [inquiries, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  const handleStatusChange = async (
    sid: string,
    nextStatus: InquiryStatus
  ) => {
    setBusySid(sid);
    try {
      const res = await trackedFetch(
        `/api/super-admin/demo-inquiries/${sid}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ Status: nextStatus }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to update status");
        return;
      }
      setInquiries((prev) =>
        prev.map((item) =>
          item.DemoInquirySID === sid ? { ...item, Status: nextStatus } : item
        )
      );
      toast.success(`Marked as ${STATUS_BADGE[nextStatus].label}`);
      router.refresh();
    } catch {
      toast.error("Network error while updating status");
    } finally {
      setBusySid(null);
    }
  };

  const handleDelete = async (sid: string) => {
    if (!window.confirm("Delete this demo inquiry permanently?")) return;
    setBusySid(sid);
    try {
      const res = await trackedFetch(
        `/api/super-admin/demo-inquiries/${sid}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to delete inquiry");
        return;
      }
      setInquiries((prev) => prev.filter((item) => item.DemoInquirySID !== sid));
      toast.success("Demo inquiry deleted");
      router.refresh();
    } catch {
      toast.error("Network error while deleting inquiry");
    } finally {
      setBusySid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Demo Inquiries
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View and manage all Book a Demo queries submitted from the public
          landing page.
        </p>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Total Queries
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {counts.total}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">New</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
              {counts.NEW}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Contacted
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-sky-700">
              {counts.CONTACTED}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Closed
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {counts.CLOSED}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, college, email, phone..."
              className="pl-9 pr-8"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "NEW", "CONTACTED", "CLOSED"] as const).map((status) => (
              <Button
                key={status}
                type="button"
                size="sm"
                variant={statusFilter === status ? "default" : "outline"}
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
              >
                {status === "ALL" ? "All" : STATUS_BADGE[status].label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {paginated.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<MessageSquareText className="size-6" />}
                title="No demo inquiries found"
                description={
                  searchQuery || statusFilter !== "ALL"
                    ? "Try clearing your search or status filter."
                    : "New submissions from the Book a Demo form will appear here."
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contact</TableHead>
                    <TableHead>Institution &amp; Role</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((row) => {
                    const isBusy = busySid === row.DemoInquirySID;
                    const badge = STATUS_BADGE[row.Status];
                    return (
                      <TableRow key={row.DemoInquirySID}>
                        <TableCell className="align-top">
                          <div className="font-semibold text-foreground">
                            {row.Name}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Mail className="size-3.5 shrink-0" />
                            <a
                              href={`mailto:${row.Email}`}
                              className="hover:underline"
                            >
                              {row.Email}
                            </a>
                          </div>
                          {row.MobileNo && (
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Phone className="size-3.5 shrink-0" />
                              <a
                                href={`tel:${row.MobileNo}`}
                                className="hover:underline"
                              >
                                {row.MobileNo}
                              </a>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="font-medium text-foreground">
                            {row.Institution}
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {row.Role}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs align-top text-sm text-muted-foreground">
                          {row.Message ? (
                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {row.Message}
                            </p>
                          ) : (
                            <span className="italic opacity-70">No message</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap align-top text-xs text-muted-foreground">
                          {formatDate(row.CreatedAt)}
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="flex flex-col gap-1.5">
                            <Badge
                              variant="outline"
                              className={`w-fit ${badge.className}`}
                            >
                              {badge.label}
                            </Badge>
                            <select
                              aria-label={`Change status for ${row.Name}`}
                              disabled={isBusy}
                              value={row.Status}
                              onChange={(e) =>
                                handleStatusChange(
                                  row.DemoInquirySID,
                                  e.target.value as InquiryStatus
                                )
                              }
                              className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                            >
                              <option value="NEW">New</option>
                              <option value="CONTACTED">Contacted</option>
                              <option value="CLOSED">Closed</option>
                            </select>
                          </div>
                        </TableCell>
                        <TableCell className="align-top text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={isBusy}
                            aria-label={`Delete inquiry from ${row.Name}`}
                            onClick={() => handleDelete(row.DemoInquirySID)}
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {filtered.length > 0 && (
            <div className="border-t border-border p-4">
              <PaginationBar
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={filtered.length}
                itemLabel="inquiries"
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

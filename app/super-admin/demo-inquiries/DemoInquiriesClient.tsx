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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/app/components/ui/alert-dialog";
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
  { label: string; variant: "warning" | "secondary" | "success" }
> = {
  NEW: { label: "New", variant: "warning" },
  CONTACTED: { label: "Contacted", variant: "secondary" },
  CLOSED: { label: "Closed", variant: "success" },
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
    <div className="space-y-6 animate-fade-in">
      {/* Header (matches Admin panel) */}
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          Demo Inquiries
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          View and manage all Book a Demo queries submitted from the public
          landing page.
        </p>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover:shadow-md transition-all">
          <CardContent className="p-5">
            <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              Total Queries
            </h3>
            <p className="text-3xl font-bold text-foreground mt-1">
              {counts.total.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-all">
          <CardContent className="p-5">
            <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              New
            </h3>
            <p className="text-3xl font-bold text-foreground mt-1">
              {counts.NEW.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-all">
          <CardContent className="p-5">
            <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              Contacted
            </h3>
            <p className="text-3xl font-bold text-foreground mt-1">
              {counts.CONTACTED.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-all">
          <CardContent className="p-5">
            <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              Closed
            </h3>
            <p className="text-3xl font-bold text-foreground mt-1">
              {counts.CLOSED.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter Bar (matches Admin InstitutesClient) */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, college, email, or phone..."
              className="pl-10 pr-9"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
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

      {/* Empty State or Table (exact Admin InstitutesClient table pattern) */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquareText className="size-8" />}
          title={
            searchQuery || statusFilter !== "ALL"
              ? "No matching demo inquiries found"
              : "No demo inquiries yet"
          }
          description={
            searchQuery || statusFilter !== "ALL"
              ? "Try clearing your search or status filter."
              : "New submissions from the Book a Demo form on your landing page will appear here automatically."
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Institution</TableHead>
                <TableHead>Role</TableHead>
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
                    <TableCell>
                      <div className="font-bold text-foreground">{row.Name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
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
                    <TableCell>
                      <div className="font-bold text-foreground">
                        {row.Institution}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{row.Role}</Badge>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      {row.Message ? (
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
                          {row.Message}
                        </p>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="text-xs text-muted-foreground font-medium">
                        {formatDate(row.CreatedAt)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1.5">
                        <Badge variant={badge.variant} className="w-fit font-bold">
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
                          className="h-8 rounded-md border border-border bg-background px-2 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                        >
                          <option value="NEW">New</option>
                          <option value="CONTACTED">Contacted</option>
                          <option value="CLOSED">Closed</option>
                        </select>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={isBusy}
                            aria-label={`Delete inquiry from ${row.Name}`}
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              Delete demo inquiry?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently remove the inquiry from{" "}
                              <span className="font-semibold text-foreground">
                                {row.Name}
                              </span>{" "}
                              ({row.Institution}). This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(row.DemoInquirySID)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <div className="p-4 border-t border-border">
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
        </Card>
      )}
    </div>
  );
}

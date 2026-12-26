"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Building2,
  Calendar,
  CreditCard,
  Eye,
  Mail,
  MessageSquareText,
  Phone,
  Search,
  Trash2,
  User,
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
import { SuperAdminModal } from "@/app/super-admin/components/SuperAdminModal";
import { PaginationBar } from "@/app/components/PaginationBar";
import { ThemedSelect } from "@/app/components/ui/themed-select";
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
  RequestedPlan?: string | null;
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

const STATUS_OPTIONS = [
  { value: "NEW", label: "New" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "CLOSED", label: "Closed" },
];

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
  const [viewingInquiry, setViewingInquiry] = useState<DemoInquiryRow | null>(
    null
  );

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
        <Card>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Name</TableHead>
                <TableHead>Institution</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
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
                  <TableRow key={row.DemoInquirySID} className="group">
                    <TableCell>
                      <div className="font-bold text-sm text-foreground">
                        {row.Name}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-sm text-foreground">
                        {row.Institution}
                      </div>
                      {row.RequestedPlan ? (
                        <Badge variant="outline" className="mt-1 text-[10px]">
                          Plan: {row.RequestedPlan}
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <a
                        href={`mailto:${row.Email}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                      >
                        <Mail className="size-3.5 shrink-0" />
                        <span>{row.Email}</span>
                      </a>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {row.MobileNo ? (
                        <a
                          href={`tel:${row.MobileNo}`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                        >
                          <Phone className="size-3.5 shrink-0" />
                          <span>{row.MobileNo}</span>
                        </a>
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
                      <div className="flex items-center gap-2 min-w-[190px]">
                        <Badge variant={badge.variant} className="shrink-0 font-bold">
                          {badge.label}
                        </Badge>
                        <ThemedSelect
                          ariaLabel={`Change status for ${row.Name}`}
                          disabled={isBusy}
                          value={row.Status}
                          onChange={(val) =>
                            handleStatusChange(
                              row.DemoInquirySID,
                              val as InquiryStatus
                            )
                          }
                          options={STATUS_OPTIONS}
                          triggerClassName="h-8 py-1 text-xs"
                          className="w-[120px]"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Link
                          href={`/super-admin/orders/create?inquiry=${row.DemoInquirySID}`}
                          title="Create Order"
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Create order for ${row.Institution}`}
                            className="size-8 text-primary hover:text-primary"
                          >
                            <CreditCard className="size-4" />
                          </Button>
                        </Link>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setViewingInquiry(row)}
                          title="View Inquiry Details"
                          aria-label={`View details for ${row.Name}`}
                          className="size-8 text-muted-foreground hover:text-foreground"
                        >
                          <Eye className="size-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isBusy}
                              title="Delete Inquiry"
                              aria-label={`Delete inquiry from ${row.Name}`}
                              className="size-8 text-muted-foreground hover:text-destructive"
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
                      </div>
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

      {/* View Full Inquiry Details Modal */}
      <SuperAdminModal
        open={Boolean(viewingInquiry)}
        onClose={() => setViewingInquiry(null)}
        maxWidthClass="max-w-xl"
        title={viewingInquiry?.Name}
        badge={
          viewingInquiry ? (
            <Badge variant={STATUS_BADGE[viewingInquiry.Status].variant}>
              {STATUS_BADGE[viewingInquiry.Status].label}
            </Badge>
          ) : null
        }
        description={viewingInquiry?.Institution}
        footer={
          <Button
            type="button"
            variant="outline"
            onClick={() => setViewingInquiry(null)}
          >
            Close
          </Button>
        }
      >
            {viewingInquiry && (
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <User className="size-3.5" />
                      Role
                    </div>
                    <div className="mt-1 font-semibold text-foreground">
                      {viewingInquiry.Role}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Building2 className="size-3.5" />
                      Institution
                    </div>
                    <div className="mt-1 font-semibold text-foreground">
                      {viewingInquiry.Institution}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Mail className="size-3.5" />
                      Email
                    </div>
                    <a
                      href={`mailto:${viewingInquiry.Email}`}
                      className="mt-1 block break-all font-medium text-foreground hover:underline"
                    >
                      {viewingInquiry.Email}
                    </a>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Phone className="size-3.5" />
                      Phone
                    </div>
                    <div className="mt-1 font-medium text-foreground">
                      {viewingInquiry.MobileNo ? (
                        <a
                          href={`tel:${viewingInquiry.MobileNo}`}
                          className="hover:underline"
                        >
                          {viewingInquiry.MobileNo}
                        </a>
                      ) : (
                        "—"
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <Calendar className="size-3.5" />
                    Submitted On
                  </div>
                  <div className="mt-1 font-medium text-foreground">
                    {formatDate(viewingInquiry.CreatedAt)}
                  </div>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <MessageSquareText className="size-3.5" />
                    Message
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                    {viewingInquiry.Message?.trim() || "No message provided."}
                  </p>
                </div>
              </div>
            )}
      </SuperAdminModal>
    </div>
  );
}

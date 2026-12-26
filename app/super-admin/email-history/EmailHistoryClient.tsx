"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Eye, Loader2, Mail, Search, Send } from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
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
import { SuperAdminModal } from "@/app/super-admin/components/SuperAdminModal";
import { trackedFetch } from "@/app/lib/trackedFetch";

interface HistoryRow {
  OutboxSID: string;
  EventType: string;
  RecipientEmail: string;
  Status: string;
  Payload: {
    audience?: string;
    collegeName?: string;
    subject?: string;
    invoiceNumber?: string;
  } | null;
  CreatedAt: string;
  SentAt: string | null;
  LastError: string | null;
  Colleges: { CollegeName: string } | null;
}

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function EmailHistoryClient() {
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "SENT" | "FAILED" | "PENDING"
  >("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [viewing, setViewing] = useState<HistoryRow | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trackedFetch("/api/super-admin/email-history");
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load email history");
        return;
      }
      setHistory(data.history || []);
    } catch {
      toast.error("Failed to load email history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const stats = useMemo(() => {
    let sent = 0;
    let failed = 0;
    let pending = 0;
    for (const row of history) {
      if (row.Status === "SENT") sent += 1;
      else if (row.Status === "FAILED") failed += 1;
      else pending += 1;
    }
    return { total: history.length, sent, failed, pending };
  }, [history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((row) => {
      if (statusFilter !== "ALL" && row.Status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.RecipientEmail.toLowerCase().includes(q) ||
        (row.Payload?.subject || "").toLowerCase().includes(q) ||
        (row.Payload?.collegeName || "").toLowerCase().includes(q) ||
        (row.Colleges?.CollegeName || "").toLowerCase().includes(q) ||
        row.EventType.toLowerCase().includes(q)
      );
    });
  }, [history, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize]
  );

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Email History
          </h1>
          <p className="text-sm text-muted-foreground">
            Audit all sent activation invites, announcements, demo follow-ups, and custom emails.
          </p>
        </div>
        <Link href="/super-admin/emails">
          <Button className="gap-2">
            <Send className="size-4" />
            Send Email
          </Button>
        </Link>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Total Emails</p>
            <p className="mt-1 text-2xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Sent</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">{stats.sent}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Failed</p>
            <p className="mt-1 text-2xl font-bold text-destructive">{stats.failed}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Pending</p>
            <p className="mt-1 text-2xl font-bold text-amber-600">{stats.pending}</p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Status Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search recipient, college, subject, type..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["ALL", "SENT", "FAILED", "PENDING"] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? "default" : "outline"}
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
              >
                {st === "ALL" ? "All" : st}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Email History Table */}
      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="mr-2 size-5 animate-spin" />
            Loading email history...
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Mail className="size-8" />}
          title="No emails found"
          description="Emails sent from the Email Center will appear here automatically."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Recipient</TableHead>
                <TableHead>College</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Sent At</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((row) => (
                <TableRow key={row.OutboxSID} className="group">
                  <TableCell className="text-sm font-medium">
                    {row.RecipientEmail}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {row.Payload?.collegeName ||
                      row.Colleges?.CollegeName ||
                      "—"}
                  </TableCell>
                  <TableCell className="text-sm max-w-[280px] truncate">
                    {row.Payload?.subject || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[11px]">
                      {row.EventType}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDateTime(row.SentAt || row.CreatedAt)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.Status === "SENT"
                          ? "success"
                          : row.Status === "FAILED"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {row.Status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setViewing(row)}
                        title="View Email Details"
                        aria-label={`View email to ${row.RecipientEmail}`}
                        className="size-8 text-muted-foreground hover:text-foreground"
                      >
                        <Eye className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="border-t border-border p-4">
            <PaginationBar
              currentPage={currentPage}
              pageSize={pageSize}
              totalItems={filtered.length}
              itemLabel="emails"
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </div>
        </Card>
      )}

      {/* View Email Details Modal */}
      <SuperAdminModal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        maxWidthClass="max-w-xl"
        title="Email Details"
        badge={
          viewing ? (
            <Badge
              variant={
                viewing.Status === "SENT"
                  ? "success"
                  : viewing.Status === "FAILED"
                    ? "destructive"
                    : "warning"
              }
            >
              {viewing.Status}
            </Badge>
          ) : null
        }
        description={viewing?.RecipientEmail}
        footer={
          <Button
            type="button"
            variant="outline"
            onClick={() => setViewing(null)}
          >
            Close
          </Button>
        }
      >
        {viewing ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Recipient
                </p>
                <p className="mt-1 font-medium break-all">
                  {viewing.RecipientEmail}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  College
                </p>
                <p className="mt-1 font-medium">
                  {viewing.Payload?.collegeName ||
                    viewing.Colleges?.CollegeName ||
                    "—"}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Type
                </p>
                <p className="mt-1 font-medium">{viewing.EventType}</p>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Sent At
                </p>
                <p className="mt-1 font-medium">
                  {formatDateTime(viewing.SentAt || viewing.CreatedAt)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Subject
              </p>
              <p className="mt-1 font-medium text-foreground">
                {viewing.Payload?.subject || "—"}
              </p>
            </div>

            {viewing.Payload?.invoiceNumber ? (
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Invoice Reference
                </p>
                <p className="mt-1 font-mono font-semibold text-primary">
                  {viewing.Payload.invoiceNumber}
                </p>
              </div>
            ) : null}

            {viewing.LastError ? (
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                <p className="font-semibold uppercase tracking-wider">Error</p>
                <p className="mt-1">{viewing.LastError}</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </SuperAdminModal>
    </div>
  );
}

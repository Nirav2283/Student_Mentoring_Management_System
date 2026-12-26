"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import {
  DESCRIPTION_MAX_LENGTH,
  InstituteFormSchema,
  getZodFieldErrors,
} from "@/app/lib/validation";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Textarea } from "@/app/components/ui/textarea";
import { Badge } from "@/app/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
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
import { usePlanEntitlements } from "@/app/components/PlanEntitlementsProvider";
import { LimitReachedModal } from "@/app/components/LimitReachedModal";
import {
  buildLimitExceededMessage,
  isLimitReached,
} from "@/app/lib/entitlementTypes";
import {
  Landmark,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Loader2,
  Building2,
  Lock,
} from "lucide-react";

export interface InstituteRow {
  InstituteSID: string;
  InstituteName: string;
  InstituteCode: string;
  DegreeName: string | null;
  Description: string | null;
  IsActive: boolean;
  departmentCount: number;
}

export default function InstitutesClient({
  initialInstitutes,
}: {
  initialInstitutes: InstituteRow[];
}) {
  const router = useRouter();
  const entitlements = usePlanEntitlements();
  const [institutes, setInstitutes] = useState<InstituteRow[]>(initialInstitutes);
  const [limitModal, setLimitModal] = useState<{ open: boolean; message: string }>({
    open: false,
    message: "",
  });
  const instituteLimit = entitlements?.limits.maxInstitutes ?? -1;
  const instituteLimitBlocked = entitlements
    ? !entitlements.hasActivePlan || isLimitReached(institutes.length, instituteLimit)
    : false;
  const instituteLimitMessage = entitlements
    ? buildLimitExceededMessage({
        resource: "institutes",
        current: institutes.length,
        limit: entitlements.hasActivePlan ? instituteLimit : 0,
        addCount: 1,
        planName: entitlements.planName,
        hasActivePlan: entitlements.hasActivePlan,
      })
    : "";
  const [activeTab, setActiveTab] = useState<"list" | "form">("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editingSid, setEditingSid] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    InstituteName: "",
    InstituteCode: "",
    DegreeName: "",
    Description: "",
    IsActive: true,
  });

  const filteredInstitutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return institutes;
    return institutes.filter(
      (ins) =>
        ins.InstituteName.toLowerCase().includes(q) ||
        ins.InstituteCode.toLowerCase().includes(q) ||
        (ins.DegreeName || "").toLowerCase().includes(q) ||
        (ins.Description || "").toLowerCase().includes(q)
    );
  }, [institutes, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredInstitutes.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedInstitutes = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredInstitutes.slice(start, start + pageSize);
  }, [filteredInstitutes, currentPage, pageSize]);

  const openCreateTab = () => {
    if (instituteLimitBlocked) {
      setLimitModal({ open: true, message: instituteLimitMessage });
      return;
    }
    setEditingSid(null);
    setFieldErrors({});
    setForm({
      InstituteName: "",
      InstituteCode: "",
      DegreeName: "",
      Description: "",
      IsActive: true,
    });
    setActiveTab("form");
  };

  const openEditTab = (ins: InstituteRow) => {
    setEditingSid(ins.InstituteSID);
    setFieldErrors({});
    setForm({
      InstituteName: ins.InstituteName,
      InstituteCode: ins.InstituteCode,
      DegreeName: ins.DegreeName ?? "",
      Description: ins.Description ?? "",
      IsActive: ins.IsActive,
    });
    setActiveTab("form");
  };

  const switchToListTab = () => {
    setActiveTab("list");
    setEditingSid(null);
    setFieldErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const parsed = InstituteFormSchema.safeParse(form);
    if (!parsed.success) {
      const errs = getZodFieldErrors(parsed.error);
      setFieldErrors(errs);
      toast.error(Object.values(errs)[0] || "Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingSid
        ? `/api/institutes/${editingSid}`
        : "/api/institutes";
      const method = editingSid ? "PATCH" : "POST";

      const res = await trackedFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        if (res.status === 403 && data.limitExceeded) {
          setLimitModal({ open: true, message: data.message });
        } else if (data.field) {
          setFieldErrors({ [data.field]: data.message });
        }
        toast.error(data.message || "Failed to save institute / programme");
        return;
      }

      const saved: InstituteRow = data.institute;
      if (editingSid) {
        setInstitutes((prev) =>
          prev
            .map((ins) => (ins.InstituteSID === editingSid ? saved : ins))
            .sort((a, b) => a.InstituteCode.localeCompare(b.InstituteCode))
        );
        toast.success("Institute / programme updated");
      } else {
        setInstitutes((prev) =>
          [...prev, saved].sort((a, b) =>
            a.InstituteCode.localeCompare(b.InstituteCode)
          )
        );
        toast.success("Institute / programme created");
      }

      switchToListTab();
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (ins: InstituteRow) => {
    try {
      const res = await trackedFetch(`/api/institutes/${ins.InstituteSID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          InstituteName: ins.InstituteName,
          InstituteCode: ins.InstituteCode,
          DegreeName: ins.DegreeName ?? "",
          Description: ins.Description ?? "",
          IsActive: !ins.IsActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to update status");
        return;
      }
      setInstitutes((prev) =>
        prev.map((item) =>
          item.InstituteSID === ins.InstituteSID ? data.institute : item
        )
      );
      toast.success(
        `${ins.InstituteCode} marked as ${!ins.IsActive ? "Active" : "Inactive"}`
      );
      router.refresh();
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleDelete = async (ins: InstituteRow) => {
    try {
      const res = await trackedFetch(`/api/institutes/${ins.InstituteSID}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to delete institute / programme");
        return;
      }
      setInstitutes((prev) =>
        prev.filter((item) => item.InstituteSID !== ins.InstituteSID)
      );
      toast.success("Institute / programme deleted");
      router.refresh();
    } catch {
      toast.error("Failed to delete institute / programme");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          Institutes &amp; Programs
        </h1>
        <p className="text-muted-foreground mt-1">
          Configure your college&apos;s institutes and degree programmes.
        </p>
      </div>

      {/* Horizontal Tab Switcher */}
      <div className="flex p-1 bg-muted rounded-xl w-fit">
        <button
          type="button"
          onClick={switchToListTab}
          className={`px-6 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${activeTab === "list"
            ? "bg-card text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
            }`}
        >
          Institute List ({institutes.length})
        </button>
        <button
          type="button"
          onClick={openCreateTab}
          className={`inline-flex items-center gap-1.5 px-6 py-2 rounded-lg text-sm font-bold transition-all ${
            instituteLimitBlocked && !editingSid
              ? "text-destructive/80 hover:bg-destructive/5 cursor-not-allowed"
              : activeTab === "form"
                ? "bg-card text-foreground shadow-sm cursor-pointer"
                : "text-muted-foreground hover:text-foreground cursor-pointer"
          }`}
          title={instituteLimitBlocked && !editingSid ? instituteLimitMessage : undefined}
        >
          {instituteLimitBlocked && !editingSid && <Lock className="size-3.5" />}
          {editingSid ? "Edit Institute" : "Add Institute"}
        </button>
      </div>

      {activeTab === "form" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl font-black">
              <Landmark className="size-5 text-primary" />
              {editingSid
                ? "Edit Institute / Programme"
                : "Add Institute / Programme"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-2">
                  <Label htmlFor="InstituteName">
                    Institute / Programme Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="InstituteName"
                    placeholder="e.g. School of Technology"
                    className={fieldErrors.InstituteName ? "border-destructive" : ""}
                    value={form.InstituteName}
                    onChange={(e) =>
                      setForm({ ...form, InstituteName: e.target.value })
                    }
                  />
                  {fieldErrors.InstituteName && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.InstituteName}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="InstituteCode">
                    Short Code <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="InstituteCode"
                    placeholder="e.g. SoT"
                    className={fieldErrors.InstituteCode ? "border-destructive" : ""}
                    value={form.InstituteCode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        InstituteCode: e.target.value.toUpperCase(),
                      })
                    }
                  />
                  {fieldErrors.InstituteCode && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.InstituteCode}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="DegreeName">Degree / Programme Level</Label>
                <Input
                  id="DegreeName"
                  placeholder="e.g. B.Tech / M.Tech, Diploma, BCA / B.Sc, BBA / MBA"
                  className={fieldErrors.DegreeName ? "border-destructive" : ""}
                  value={form.DegreeName}
                  onChange={(e) =>
                    setForm({ ...form, DegreeName: e.target.value })
                  }
                />
                {fieldErrors.DegreeName && (
                  <p className="text-xs font-medium text-destructive">
                    {fieldErrors.DegreeName}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="Description">Description (Optional)</Label>
                  <span className="text-xs text-muted-foreground">
                    {form.Description.length}/{DESCRIPTION_MAX_LENGTH}
                  </span>
                </div>
                <Textarea
                  id="Description"
                  rows={3}
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  placeholder="Brief notes about this institute or degree programme..."
                  value={form.Description}
                  onChange={(e) =>
                    setForm({ ...form, Description: e.target.value })
                  }
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <input
                  id="IsActive"
                  type="checkbox"
                  checked={form.IsActive}
                  onChange={(e) =>
                    setForm({ ...form, IsActive: e.target.checked })
                  }
                  className="size-4 rounded border-border accent-primary cursor-pointer"
                />
                <Label htmlFor="IsActive" className="cursor-pointer">
                  Active institute / programme (available when creating departments)
                </Label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={switchToListTab}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : editingSid ? (
                    "Save Changes"
                  ) : (
                    "Create Institute"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Search Bar */}
          {institutes.length > 0 && (
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by institute name, code, or degree..."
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
              </CardContent>
            </Card>
          )}

          {filteredInstitutes.length === 0 ? (
            <EmptyState
              icon={<Landmark className="size-8" />}
              title={
                searchQuery
                  ? "No matching institutes found"
                  : "No institutes or programmes yet"
              }
              description={
                searchQuery
                  ? "Try clearing your search filter."
                  : "Add institutes or degree programmes (e.g. DIET - B.Tech, DIET-DIP - Diploma, DICA - BCA) to organize your departments."
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Institute / Programme</TableHead>
                    <TableHead>Degree</TableHead>
                    <TableHead>Departments</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedInstitutes.map((ins) => (
                    <TableRow key={ins.InstituteSID}>
                      <TableCell>
                        <Badge variant="outline" className="font-bold">
                          {ins.InstituteCode}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-bold text-foreground">
                          {ins.InstituteName}
                        </div>
                        {ins.Description && (
                          <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                            {ins.Description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {ins.DegreeName ? (
                          <Badge variant="secondary">{ins.DegreeName}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                          <Building2 className="size-4 text-muted-foreground" />
                          {ins.departmentCount}
                        </span>
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(ins)}
                          className="cursor-pointer"
                          title="Click to toggle status"
                        >
                          <Badge
                            variant={ins.IsActive ? "default" : "secondary"}
                          >
                            {ins.IsActive ? "Active" : "Inactive"}
                          </Badge>
                        </button>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditTab(ins)}
                            title="Edit institute"
                          >
                            <Pencil className="size-4" />
                          </Button>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground hover:text-destructive"
                                title="Delete institute"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  Delete {ins.InstituteCode}?
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently remove{" "}
                                  <strong>{ins.InstituteName}</strong>. You can
                                  only delete an institute/programme that has no
                                  departments assigned.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(ins)}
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
                  ))}
                </TableBody>
              </Table>

              <div className="p-4 border-t border-border">
                <PaginationBar
                  currentPage={currentPage}
                  pageSize={pageSize}
                  totalItems={filteredInstitutes.length}
                  itemLabel="institutes"
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setPage(1);
                  }}
                />
              </div>
            </Card>
          )}
        </>
      )}
      <LimitReachedModal
        open={limitModal.open}
        onClose={() => setLimitModal({ open: false, message: "" })}
        title="Institute Limit Reached"
        message={limitModal.message || instituteLimitMessage}
        current={institutes.length}
        limit={entitlements?.hasActivePlan ? instituteLimit : 0}
        attemptedAdd={1}
        planName={entitlements?.planName}
      />
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import {
  DESCRIPTION_MAX_LENGTH,
  DepartmentFormSchema,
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
import { ThemedSelect } from "@/app/components/ui/themed-select";
import { usePlanEntitlements } from "@/app/components/PlanEntitlementsProvider";
import { LimitReachedModal } from "@/app/components/LimitReachedModal";
import {
  buildLimitExceededMessage,
  isLimitReached,
} from "@/app/lib/entitlementTypes";
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Loader2,
  Users,
  GraduationCap,
  Lock,
} from "lucide-react";

export interface InstituteOption {
  InstituteSID: string;
  InstituteName: string;
  InstituteCode: string;
  DegreeName: string | null;
}

export interface DepartmentRow {
  DepartmentSID: string;
  DepartmentName: string;
  DepartmentCode: string | null;
  Description: string | null;
  IsActive: boolean;
  Institute: InstituteOption | null;
  _count: {
    student: number;
    mentor: number;
  };
}

export default function DepartmentsClient({
  initialDepartments,
  institutes,
}: {
  initialDepartments: DepartmentRow[];
  institutes: InstituteOption[];
}) {
  const router = useRouter();
  const entitlements = usePlanEntitlements();
  const [departments, setDepartments] = useState<DepartmentRow[]>(initialDepartments);
  const [limitModal, setLimitModal] = useState<{ open: boolean; message: string }>({
    open: false,
    message: "",
  });
  const deptLimit = entitlements?.limits.maxDepartments ?? -1;
  const deptLimitBlocked = entitlements
    ? !entitlements.hasActivePlan || isLimitReached(departments.length, deptLimit)
    : false;
  const deptLimitMessage = entitlements
    ? buildLimitExceededMessage({
        resource: "departments",
        current: departments.length,
        limit: entitlements.hasActivePlan ? deptLimit : 0,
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
    InstituteSID: "",
    DepartmentName: "",
    DepartmentCode: "",
    Description: "",
    IsActive: true,
  });

  const filteredDepartments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(
      (d) =>
        d.DepartmentName.toLowerCase().includes(q) ||
        (d.DepartmentCode || "").toLowerCase().includes(q) ||
        (d.Institute?.InstituteCode || "").toLowerCase().includes(q) ||
        (d.Institute?.InstituteName || "").toLowerCase().includes(q) ||
        (d.Institute?.DegreeName || "").toLowerCase().includes(q) ||
        (d.Description || "").toLowerCase().includes(q)
    );
  }, [departments, searchQuery]);

  const openCreateTab = () => {
    if (deptLimitBlocked) {
      setLimitModal({ open: true, message: deptLimitMessage });
      return;
    }
    setEditingSid(null);
    setFieldErrors({});
    setForm({
      InstituteSID: "",
      DepartmentName: "",
      DepartmentCode: "",
      Description: "",
      IsActive: true,
    });
    setActiveTab("form");
  };

  const openEditTab = (dept: DepartmentRow) => {
    setEditingSid(dept.DepartmentSID);
    setFieldErrors({});
    setForm({
      InstituteSID: dept.Institute?.InstituteSID ?? "",
      DepartmentName: dept.DepartmentName,
      DepartmentCode: dept.DepartmentCode ?? "",
      Description: dept.Description ?? "",
      IsActive: dept.IsActive,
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

    const parsed = DepartmentFormSchema.safeParse(form);
    if (!parsed.success) {
      const errs = getZodFieldErrors(parsed.error);
      setFieldErrors(errs);
      toast.error(Object.values(errs)[0] || "Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingSid
        ? `/api/departments/${editingSid}`
        : "/api/departments";
      const method = editingSid ? "PATCH" : "POST";

      const res = await trackedFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.message || "Failed to save department.";
        if (res.status === 403 && data.limitExceeded) {
          setLimitModal({ open: true, message: msg });
        } else if (data.field) {
          setFieldErrors({ [data.field]: msg });
        }
        toast.error(msg);
        return;
      }

      if (editingSid) {
        setDepartments((prev) =>
          prev
            .map((d) => (d.DepartmentSID === editingSid ? data.department : d))
            .sort((a, b) => a.DepartmentName.localeCompare(b.DepartmentName))
        );
        toast.success("Department updated successfully!");
      } else {
        setDepartments((prev) =>
          [...prev, data.department].sort((a, b) =>
            a.DepartmentName.localeCompare(b.DepartmentName)
          )
        );
        toast.success("Department created successfully!");
      }

      switchToListTab();
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (dept: DepartmentRow) => {
    try {
      const res = await trackedFetch(`/api/departments/${dept.DepartmentSID}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to delete department.");
        return;
      }

      setDepartments((prev) =>
        prev.filter((d) => d.DepartmentSID !== dept.DepartmentSID)
      );
      toast.success("Department deleted successfully!");
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete department. Please try again.");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          Departments
        </h1>
        <p className="text-muted-foreground mt-1">
          Configure your college&apos;s academic departments for students and mentors.
        </p>
      </div>

      {/* Horizontal Tab Switcher */}
      <div className="flex p-1 bg-muted rounded-xl w-fit">
        <button
          type="button"
          onClick={switchToListTab}
          className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${
            activeTab === "list"
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Department List ({departments.length})
        </button>
        <button
          type="button"
          onClick={openCreateTab}
          className={`inline-flex items-center gap-1.5 px-6 py-2 rounded-lg text-sm font-bold transition-all ${
            deptLimitBlocked && !editingSid
              ? "text-destructive/80 hover:bg-destructive/5 cursor-not-allowed"
              : activeTab === "form"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
          }`}
          title={deptLimitBlocked && !editingSid ? deptLimitMessage : undefined}
        >
          {deptLimitBlocked && !editingSid && <Lock className="size-3.5" />}
          {editingSid ? "Edit Department" : "Add Department"}
        </button>
      </div>

      {/* Tab 2: Add / Edit Department Form */}
      {activeTab === "form" && (
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <CardTitle className="text-lg">
              {editingSid ? "Edit Department" : "Add New Department"}
            </CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={switchToListTab}
              aria-label="Back to department list"
            >
              <X className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form noValidate onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="dept-institute">
                  Institute / Programme (Optional)
                </Label>
                <ThemedSelect
                  value={form.InstituteSID}
                  onChange={(val) =>
                    setForm({ ...form, InstituteSID: val })
                  }
                  placeholder="Select Institute / Programme..."
                  searchPlaceholder="Search institutes..."
                  searchable
                  options={[
                    { value: "", label: "No Institute (College-wide)" },
                    ...institutes.map((ins) => ({
                      value: ins.InstituteSID,
                      label: `${ins.InstituteCode} — ${ins.InstituteName}${
                        ins.DegreeName ? ` (${ins.DegreeName})` : ""
                      }`,
                    })),
                  ]}
                />
                {fieldErrors.InstituteSID && (
                  <p className="text-xs text-destructive font-medium">
                    {fieldErrors.InstituteSID}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dept-name">
                    Department Name
                    <span className="text-red-500 ml-0.5" aria-hidden="true">
                      *
                    </span>
                  </Label>
                  <Input
                    id="dept-name"
                    maxLength={100}
                    placeholder="e.g. Computer Science & Engineering"
                    className={
                      fieldErrors.DepartmentName ? "border-destructive" : ""
                    }
                    value={form.DepartmentName}
                    onChange={(e) =>
                      setForm({ ...form, DepartmentName: e.target.value })
                    }
                  />
                  {fieldErrors.DepartmentName && (
                    <p className="text-xs text-destructive font-medium">
                      {fieldErrors.DepartmentName}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dept-code">Department Code (Optional)</Label>
                  <Input
                    id="dept-code"
                    maxLength={20}
                    placeholder="e.g. CSE"
                    className={
                      fieldErrors.DepartmentCode ? "border-destructive" : ""
                    }
                    value={form.DepartmentCode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        DepartmentCode: e.target.value.toUpperCase(),
                      })
                    }
                  />
                  {fieldErrors.DepartmentCode && (
                    <p className="text-xs text-destructive font-medium">
                      {fieldErrors.DepartmentCode}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="dept-desc">Description (Optional)</Label>
                  <span className="text-[11px] text-muted-foreground">
                    {form.Description.length} / {DESCRIPTION_MAX_LENGTH}
                  </span>
                </div>
                <Textarea
                  id="dept-desc"
                  rows={2}
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  placeholder="Brief overview of the department..."
                  className={
                    fieldErrors.Description ? "border-destructive" : ""
                  }
                  value={form.Description}
                  onChange={(e) =>
                    setForm({ ...form, Description: e.target.value })
                  }
                />
                {fieldErrors.Description && (
                  <p className="text-xs text-destructive font-medium">
                    {fieldErrors.Description}
                  </p>
                )}
              </div>

              {editingSid && (
                <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.IsActive}
                    onChange={(e) =>
                      setForm({ ...form, IsActive: e.target.checked })
                    }
                    className="size-4 rounded border-border accent-amber-500"
                  />
                  Active (available in student and mentor dropdowns)
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={switchToListTab}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting} className="gap-2">
                  {submitting && <Loader2 className="size-4 animate-spin" />}
                  {editingSid ? "Update Department" : "Create Department"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Tab 1: Department List */}
      {activeTab === "list" && (
        <>
          {/* Search Bar */}
          {departments.length > 0 && (
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    className="pl-10 pr-9"
                    placeholder="Search by department name or code..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Departments Table */}
          <Card>
            {departments.length === 0 ? (
              <EmptyState
                icon={<Building2 className="size-6" />}
                title="No departments configured yet"
                description="Create your college's departments so you can assign them when adding students and mentors."
                action={
                  <Button onClick={openCreateTab} className="gap-2">
                    <Plus className="size-4" />
                    Add Department
                  </Button>
                }
              />
            ) : filteredDepartments.length === 0 ? (
              <EmptyState
                icon={<Building2 className="size-6" />}
                title="No matching departments found"
                description={`No departments matched "${searchQuery}".`}
                action={
                  <Button variant="outline" onClick={() => setSearchQuery("")}>
                    Clear Search
                  </Button>
                }
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Department</TableHead>
                    <TableHead>Institute / Program</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Students</TableHead>
                    <TableHead>Mentors</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDepartments
                    .slice(
                      (Math.min(page, Math.max(1, Math.ceil(filteredDepartments.length / pageSize))) - 1) * pageSize,
                      Math.min(page, Math.max(1, Math.ceil(filteredDepartments.length / pageSize))) * pageSize
                    )
                    .map((dept) => (
                    <TableRow key={dept.DepartmentSID} className="group">
                      <TableCell>
                        <div className="font-bold text-sm text-foreground">
                          {dept.DepartmentName}
                        </div>
                        {dept.Description && (
                          <div className="text-xs text-muted-foreground max-w-md truncate">
                            {dept.Description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {dept.Institute ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="secondary" className="font-bold">
                              {dept.Institute.InstituteCode}
                            </Badge>
                            {dept.Institute.DegreeName && (
                              <span className="text-xs text-muted-foreground">
                                {dept.Institute.DegreeName}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {dept.DepartmentCode ? (
                          <Badge variant="outline" className="font-mono">
                            {dept.DepartmentCode}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="inline-flex items-center gap-1.5 text-sm font-medium">
                          <GraduationCap className="size-4 text-muted-foreground" />
                          {dept._count.student}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="inline-flex items-center gap-1.5 text-sm font-medium">
                          <Users className="size-4 text-muted-foreground" />
                          {dept._count.mentor}
                        </div>
                      </TableCell>
                      <TableCell>
                        {dept.IsActive ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="warning">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-foreground"
                            onClick={() => openEditTab(dept)}
                            title="Edit Department"
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8 text-muted-foreground hover:text-destructive"
                                title="Delete Department"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  Delete {dept.DepartmentName}?
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently remove the department. If
                                  students or mentors are currently assigned to it,
                                  reassign them or mark it inactive first.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(dept)}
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
            )}
            {filteredDepartments.length > 0 && (
              <PaginationBar
                currentPage={Math.min(page, Math.max(1, Math.ceil(filteredDepartments.length / pageSize)))}
                totalItems={filteredDepartments.length}
                pageSize={pageSize}
                itemLabel="departments"
                onPageChange={(nextPage) => setPage(nextPage)}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                }}
              />
            )}
          </Card>
        </>
      )}
      <LimitReachedModal
        open={limitModal.open}
        onClose={() => setLimitModal({ open: false, message: "" })}
        title="Department Limit Reached"
        message={limitModal.message || deptLimitMessage}
        current={departments.length}
        limit={entitlements?.hasActivePlan ? deptLimit : 0}
        attemptedAdd={1}
        planName={entitlements?.planName}
      />
    </div>
  );
}

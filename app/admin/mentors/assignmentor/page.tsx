"use client";

import React, { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { Users, UserCheck, Search, X, Pencil } from "lucide-react";
import { Input } from "@/app/components/ui/input";
import { EmptyState } from "@/app/components/EmptyState";
import { PaginationBar } from "@/app/components/PaginationBar";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import { usePlanEntitlements } from "@/app/components/PlanEntitlementsProvider";
import { FeatureLockedNotice } from "@/app/components/LimitReachedModal";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/app/components/ui/table";
import { trackedFetch } from "@/app/lib/trackedFetch";
import {
  DESCRIPTION_MAX_LENGTH,
  BulkMentorshipAssignmentSchema,
  MentorshipAssignmentSchema,
  UpdateMentorshipDatesSchema,
  formatZodErrorMessage,
} from "@/app/lib/validation";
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

export default function MentorshipManager() {
  const entitlements = usePlanEntitlements();
  if (entitlements && !entitlements.features.featMentorMapping) {
    return (
      <FeatureLockedNotice
        featureName="Mentor Assignment & Mapping"
        planName={entitlements.planName}
        hasActivePlan={entitlements.hasActivePlan}
      />
    );
  }
  return <MentorshipManagerInner />;
}

const MentorshipManagerInner = () => {
  const [activeTab, setActiveTab] = useState("active");
  const [activeMappings, setActiveMappings] = useState<any[]>([]);
  const [unassignedStudents, setUnassignedStudents] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePage, setActivePage] = useState(1);
  const [assignPage, setAssignPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");

  const [formData, setFormData] = useState<{ [key: string]: any }>({});
  const [selectedStudentSids, setSelectedStudentSids] = useState<string[]>([]);
  const [bulkMentorSid, setBulkMentorSid] = useState("");
  const [bulkFromDate, setBulkFromDate] = useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [bulkToDate, setBulkToDate] = useState("");
  const [bulkDescription, setBulkDescription] = useState("");
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [selectedActiveSids, setSelectedActiveSids] = useState<string[]>([]);
  const [bulkEnding, setBulkEnding] = useState(false);
  const [editingMapping, setEditingMapping] = useState<{
    studentMentorSid: string;
    studentName: string;
    mentorName: string;
    fromDate: string;
    toDate: string;
    description: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchData = async (nextPageSize = pageSize) => {
    try {
      setLoading(true);
      const response = await trackedFetch("/api/mentorship", { cache: "no-store" });
      const data = await response.json();
      if (data.activemappings) {
        setActiveMappings(data.activemappings);
        setActivePage((prev) =>
          Math.min(prev, Math.max(1, Math.ceil(data.activemappings.length / nextPageSize)))
        );
      }
      if (data.unassignedStudents) {
        setUnassignedStudents(data.unassignedStudents);
        setAssignPage((prev) =>
          Math.min(prev, Math.max(1, Math.ceil(data.unassignedStudents.length / nextPageSize)))
        );
      }
      if (data.mentors) setMentors(data.mentors);
    } catch (error) {
      console.error("Failed to fetch mentorship data", error);
      toast.error("Failed to load mentorship data. Please refresh the page.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleInputChange = (
    studentSid: string,
    field: string,
    value: string,
  ) => {
    setFormData((prev) => ({
      ...prev,
      [studentSid]: { ...prev[studentSid], [field]: value },
    }));
  };

  const handleAssign = async (studentSid: string) => {
    const data = formData[studentSid];

    const parsed = MentorshipAssignmentSchema.safeParse({
      studentSid,
      mentorSid: data?.mentorSid,
      fromDate: data?.fromDate ?? "",
      toDate: data?.toDate ?? "",
      description: data?.description ?? "",
    });

    if (!parsed.success) {
      toast.warning(formatZodErrorMessage(parsed.error));
      return;
    }

    try {
      const response = await trackedFetch("/api/mentorship", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const result = await response.json();

      if (response.ok) {
        toast.success("Mentor assigned successfully!");
        fetchData();
      } else {
        toast.error(result.message || "Failed to assign mentor.");
      }
    } catch (error) {
      console.error("Error during assignment:", error);
      toast.error("An unexpected error occurred. Please try again.");
    }
  };

  const toggleStudentSelection = (studentSid: string) => {
    setSelectedStudentSids((prev) =>
      prev.includes(studentSid)
        ? prev.filter((sid) => sid !== studentSid)
        : [...prev, studentSid]
    );
  };

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const row of activeMappings) {
      const sDept = row.student?.department?.DepartmentName?.trim();
      const mDept = row.mentor?.department?.DepartmentName?.trim();
      if (sDept) set.add(sDept);
      if (mDept) set.add(mDept);
    }
    for (const s of unassignedStudents) {
      const dept = s.department?.DepartmentName?.trim();
      if (dept) set.add(dept);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeMappings, unassignedStudents]);

  const filteredActiveMappings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeMappings.filter((row) => {
      const studentDept = (row.student?.department?.DepartmentName || "").trim();
      const mentorDept = (row.mentor?.department?.DepartmentName || "").trim();
      if (
        departmentFilter !== "ALL" &&
        studentDept !== departmentFilter &&
        mentorDept !== departmentFilter
      ) {
        return false;
      }
      if (!q) return true;
      const studentName = (row.student?.StudentName || "").toLowerCase();
      const enrollmentNo = (row.student?.EnrollmentNo || "").toLowerCase();
      const mentorName = (row.mentor?.MentorName || "").toLowerCase();
      return (
        studentName.includes(q) ||
        enrollmentNo.includes(q) ||
        mentorName.includes(q) ||
        studentDept.toLowerCase().includes(q) ||
        mentorDept.toLowerCase().includes(q)
      );
    });
  }, [activeMappings, searchQuery, departmentFilter]);

  const filteredUnassignedStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unassignedStudents.filter((student) => {
      const dept = (student.department?.DepartmentName || "").trim();
      if (departmentFilter !== "ALL" && dept !== departmentFilter) {
        return false;
      }
      if (!q) return true;
      const name = (student.StudentName || "").toLowerCase();
      const enrollmentNo = (student.EnrollmentNo || "").toLowerCase();
      return (
        name.includes(q) ||
        enrollmentNo.includes(q) ||
        dept.toLowerCase().includes(q)
      );
    });
  }, [unassignedStudents, searchQuery, departmentFilter]);

  const hasActiveFilter = searchQuery.trim() !== "" || departmentFilter !== "ALL";

  const clearFilters = () => {
    setSearchQuery("");
    setDepartmentFilter("ALL");
    setActivePage(1);
    setAssignPage(1);
  };

  const pagedActiveMappings = filteredActiveMappings.slice(
    (activePage - 1) * pageSize,
    activePage * pageSize
  );
  const allActivePageSelected =
    pagedActiveMappings.length > 0 &&
    pagedActiveMappings.every((m) => selectedActiveSids.includes(m.StudentMentorSID));

  const toggleActiveSelection = (studentMentorSid: string) => {
    setSelectedActiveSids((prev) =>
      prev.includes(studentMentorSid)
        ? prev.filter((sid) => sid !== studentMentorSid)
        : [...prev, studentMentorSid]
    );
  };

  const toggleActivePageSelection = () => {
    const pageSids = pagedActiveMappings.map((m) => m.StudentMentorSID);
    if (allActivePageSelected) {
      setSelectedActiveSids((prev) => prev.filter((sid) => !pageSids.includes(sid)));
    } else {
      setSelectedActiveSids((prev) => Array.from(new Set([...prev, ...pageSids])));
    }
  };

  const handleBulkEndEarly = async () => {
    if (selectedActiveSids.length === 0) return;
    try {
      setBulkEnding(true);
      const response = await trackedFetch("/api/mentorship", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentMentorSids: selectedActiveSids }),
      });
      const result = await response.json();
      if (response.ok && result.success) {
        toast.success(result.message || "Selected mentorships ended successfully!");
        setSelectedActiveSids([]);
        fetchData();
      } else {
        toast.error(result.message || "Failed to end selected mentorships.");
      }
    } catch (err) {
      console.error("Bulk end error:", err);
      toast.error("An unexpected error occurred.");
    } finally {
      setBulkEnding(false);
    }
  };

  const toDateInput = (raw: string | Date | null | undefined) => {
    if (!raw) return "";
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().split("T")[0];
  };

  const openEditMapping = (row: any) => {
    setEditingMapping({
      studentMentorSid: row.StudentMentorSID,
      studentName: row.student?.StudentName || "Student",
      mentorName: row.mentor?.MentorName || "Mentor",
      fromDate: toDateInput(row.FromDate),
      toDate: toDateInput(row.ToDate),
      description: row.Description || "",
    });
  };

  const handleSaveEditDates = async () => {
    if (!editingMapping) return;
    const parsed = UpdateMentorshipDatesSchema.safeParse({
      studentMentorSid: editingMapping.studentMentorSid,
      fromDate: editingMapping.fromDate,
      toDate: editingMapping.toDate,
      description: editingMapping.description,
    });

    if (!parsed.success) {
      toast.warning(formatZodErrorMessage(parsed.error));
      return;
    }

    try {
      setSavingEdit(true);
      const response = await trackedFetch("/api/mentorship", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();
      if (response.ok && result.success) {
        toast.success(result.message || "Mentorship dates updated!");
        setEditingMapping(null);
        fetchData();
      } else {
        toast.error(result.message || "Failed to update mentorship dates.");
      }
    } catch (err) {
      console.error("Update mentorship error:", err);
      toast.error("An unexpected error occurred.");
    } finally {
      setSavingEdit(false);
    }
  };

  const pagedUnassignedStudents = filteredUnassignedStudents.slice(
    (assignPage - 1) * pageSize,
    assignPage * pageSize
  );
  const allPageSelected =
    pagedUnassignedStudents.length > 0 &&
    pagedUnassignedStudents.every((s) => selectedStudentSids.includes(s.StudentSID));

  const togglePageSelection = () => {
    const pageSids = pagedUnassignedStudents.map((s) => s.StudentSID);
    if (allPageSelected) {
      setSelectedStudentSids((prev) => prev.filter((sid) => !pageSids.includes(sid)));
    } else {
      setSelectedStudentSids((prev) => Array.from(new Set([...prev, ...pageSids])));
    }
  };

  const handleBulkAssign = async () => {
    const parsed = BulkMentorshipAssignmentSchema.safeParse({
      studentSids: selectedStudentSids,
      mentorSid: bulkMentorSid,
      fromDate: bulkFromDate,
      toDate: bulkToDate,
      description: bulkDescription,
    });

    if (!parsed.success) {
      toast.warning(formatZodErrorMessage(parsed.error));
      return;
    }

    try {
      setBulkSubmitting(true);
      const response = await trackedFetch("/api/mentorship", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();
      if (response.ok && result.success) {
        toast.success(result.message || "Bulk mentorship assigned successfully!");
        setSelectedStudentSids([]);
        setBulkDescription("");
        fetchData();
      } else {
        toast.error(result.message || "Bulk assignment failed.");
      }
    } catch (err) {
      console.error("Bulk assignment error:", err);
      toast.error("An unexpected error occurred during bulk assignment.");
    } finally {
      setBulkSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center font-bold text-primary">
        Loading mentorship data...
      </div>
    );
  }

  const handleUnassign = async (studentMentorSid: string) => {
    try {
      const response = await trackedFetch("/api/mentorship", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentMentorSid }),
      });

      if (response.ok) {
        toast.success("Mentorship ended successfully!");
        fetchData();
      } else {
        toast.error("Failed to end mentorship. Please try again.");
      }
    } catch (err) {
      console.error(err);
      toast.error("An unexpected error occurred.");
    }
  };

  return (
    <div className="bg-background min-h-screen text-foreground font-sans">

      <main className="max-w-7xl mx-auto w-full px-6 md:px-10 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-8">
          <div className="flex flex-col gap-1">
            <h1 className="text-4xl font-black tracking-tight text-foreground">
              {activeTab === "active"
                ? "Manage Mentorship Mappings"
                : "Assign Mentors to Students"}
            </h1>
            <p className="text-muted-foreground text-base">
              {activeTab === "active"
                ? "Update or end existing student-mentor pairings."
                : "Select available mentors to pair with students needing guidance."}
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex p-1 bg-muted rounded-xl w-fit mb-6">
          <button
            onClick={() => setActiveTab("active")}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "active"
              ? "bg-card text-black shadow-sm"
              : "text-muted-foreground hover:text-black"
              }`}
          >
            Active Mappings
          </button>
          <button
            onClick={() => setActiveTab("assign")}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "assign"
              ? "bg-card text-black shadow-sm"
              : "text-muted-foreground hover:text-black"
              }`}
          >
            Assign New
          </button>
        </div>

        {/* Search & Department Filter Bar */}
        <div className="mb-6 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActivePage(1);
                setAssignPage(1);
              }}
              placeholder={
                activeTab === "active"
                  ? "Search by student name, enrollment, mentor, or department..."
                  : "Search by student name, enrollment, or department..."
              }
              className="pl-9 pr-9 h-10"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery("");
                  setActivePage(1);
                  setAssignPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="w-56">
              <ThemedSelect
                ariaLabel="Filter by department"
                value={departmentFilter}
                onChange={(val) => {
                  setDepartmentFilter(val);
                  setActivePage(1);
                  setAssignPage(1);
                }}
                options={[
                  { value: "ALL", label: "All Departments" },
                  ...departments.map((dept) => ({
                    value: dept,
                    label: dept,
                  })),
                ]}
                placeholder="All Departments"
                searchable
                searchPlaceholder="Search department..."
                emptyText="No departments found"
                triggerClassName="h-10"
              />
            </div>

            {hasActiveFilter && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="h-10 gap-1.5"
              >
                <X className="size-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Bulk End Early Bar (Active Mappings Tab) */}
        {activeTab === "active" && filteredActiveMappings.length > 0 && (
          <div className="mb-6 rounded-xl border border-border bg-card p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Bulk End Mentorships
                </h2>
                <p className="text-xs text-muted-foreground">
                  Select multiple active mappings to end them together, or edit dates per row.
                </p>
              </div>
              <Badge variant="secondary">
                {selectedActiveSids.length} selected
              </Badge>
              {filteredActiveMappings.length > pagedActiveMappings.length && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedActiveSids(
                      filteredActiveMappings.map((m) => m.StudentMentorSID)
                    )
                  }
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Select all {filteredActiveMappings.length}
                </button>
              )}
              {selectedActiveSids.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedActiveSids([])}
                  className="text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={bulkEnding || selectedActiveSids.length === 0}
                >
                  {bulkEnding
                    ? "Ending..."
                    : `End Selected Early (${selectedActiveSids.length})`}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    End {selectedActiveSids.length} Mentorship
                    {selectedActiveSids.length === 1 ? "" : "s"}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to end the {selectedActiveSids.length} selected
                    mentorship{selectedActiveSids.length === 1 ? "" : "s"} early? Past
                    session history will be preserved, and these students will become
                    available for reassignment.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleBulkEndEarly}>
                    End Selected
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}

        {/* Bulk Assignment Bar (Assign New Tab) */}
        {activeTab === "assign" && filteredUnassignedStudents.length > 0 && (
          <div className="mb-6 rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Bulk Mentor Assignment
                </h2>
                <p className="text-xs text-muted-foreground">
                  Select multiple students from the table below and assign them to one mentor in a single click.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <Badge variant="secondary">
                  {selectedStudentSids.length} selected
                </Badge>
                {filteredUnassignedStudents.length > pagedUnassignedStudents.length && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedStudentSids(filteredUnassignedStudents.map((s) => s.StudentSID))
                    }
                    className="font-semibold text-primary hover:underline"
                  >
                    Select all {filteredUnassignedStudents.length}
                  </button>
                )}
                {selectedStudentSids.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedStudentSids([])}
                    className="font-semibold text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4 space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Mentor<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                </label>
                <ThemedSelect
                  value={bulkMentorSid}
                  onChange={(val) => setBulkMentorSid(val)}
                  options={mentors.map((m) => ({
                    value: m.MentorSID,
                    label: m.MentorName,
                  }))}
                  placeholder="Select Mentor..."
                  searchable
                  searchPlaceholder="Search mentor..."
                  emptyText="No mentors found"
                  ariaLabel="Bulk select mentor"
                  triggerClassName="bg-muted h-10"
                />
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  From Date<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                </label>
                <input
                  type="date"
                  value={bulkFromDate}
                  onChange={(e) => setBulkFromDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-muted px-3 text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  To Date
                </label>
                <input
                  type="date"
                  value={bulkToDate}
                  onChange={(e) => setBulkToDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-muted px-3 text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Description
                </label>
                <input
                  type="text"
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  value={bulkDescription}
                  onChange={(e) => setBulkDescription(e.target.value)}
                  placeholder="Optional note..."
                  className="h-10 w-full rounded-lg border border-border bg-muted px-3 text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="md:col-span-2">
                <Button
                  type="button"
                  disabled={
                    bulkSubmitting ||
                    selectedStudentSids.length === 0 ||
                    !bulkMentorSid
                  }
                  onClick={handleBulkAssign}
                  className="w-full h-10"
                >
                  {bulkSubmitting
                    ? "Assigning..."
                    : `Assign (${selectedStudentSids.length})`}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Table Container */}
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          {activeTab === "active" && filteredActiveMappings.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="size-6" />}
              title={
                activeMappings.length === 0
                  ? "No active mentorship mappings"
                  : "No matching mappings found"
              }
              description={
                activeMappings.length === 0
                  ? "There are currently no students paired with mentors. Switch to the 'Assign New' tab to create pairings."
                  : "Try a different student name, mentor name, or department filter."
              }
              action={
                hasActiveFilter ? (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear Filters
                  </Button>
                ) : undefined
              }
            />
          ) : activeTab === "assign" && filteredUnassignedStudents.length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title={
                unassignedStudents.length === 0
                  ? "All students are assigned"
                  : "No matching students found"
              }
              description={
                unassignedStudents.length === 0
                  ? "Every active student currently has a mentor assigned, or no students have been added yet."
                  : "Try a different student name or department filter."
              }
              action={
                hasActiveFilter ? (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12">
                    <input
                      type="checkbox"
                      aria-label={
                        activeTab === "active"
                          ? "Select all mappings on this page"
                          : "Select all students on this page"
                      }
                      checked={
                        activeTab === "active"
                          ? allActivePageSelected
                          : allPageSelected
                      }
                      onChange={
                        activeTab === "active"
                          ? toggleActivePageSelection
                          : togglePageSelection
                      }
                      className="size-4 rounded border-border accent-amber-500 cursor-pointer"
                    />
                  </TableHead>
                  <TableHead>Student Details</TableHead>
                  <TableHead>
                    {activeTab === "active"
                      ? "Assigned Mentor"
                      : "Mentor & Description"}
                  </TableHead>
                  <TableHead>
                    {activeTab === "active"
                      ? "Status & Date"
                      : "Mentorship Period"}
                  </TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* ACTIVE TAB */}
                {activeTab === "active" &&
                  pagedActiveMappings.map((row) => {
                    const isChecked = selectedActiveSids.includes(row.StudentMentorSID);
                    return (
                      <TableRow
                        key={row.StudentMentorSID}
                        className={`group ${isChecked ? "bg-primary/5" : ""}`}
                      >
                        <TableCell>
                          <input
                            type="checkbox"
                            aria-label={`Select mentorship for ${row.student?.StudentName}`}
                            checked={isChecked}
                            onChange={() => toggleActiveSelection(row.StudentMentorSID)}
                            className="size-4 rounded border-border accent-amber-500 cursor-pointer"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-4">
                            <ProfileAvatar
                              name={row.student?.StudentName}
                              src={row.studentPhotoUrl}
                            />
                            <div>
                              <div className="text-sm font-bold text-foreground">
                                {row.student?.StudentName}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                ID: {row.student?.EnrollmentNo}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-semibold text-foreground">
                            {row.mentor?.MentorName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {row.Description || "No Description"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              new Date(row.FromDate) > new Date()
                                ? "secondary"
                                : "success"
                            }
                          >
                            {new Date(row.FromDate) > new Date()
                              ? "Upcoming"
                              : "Active"}
                          </Badge>
                          <p className="text-[11px] text-muted-foreground mt-1">
                            {new Date(row.FromDate) > new Date()
                              ? `Starts: ${new Date(row.FromDate).toLocaleDateString()}`
                              : row.ToDate
                                ? `Ends: ${new Date(row.ToDate).toLocaleDateString()}`
                                : "Ongoing"}
                          </p>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditMapping(row)}
                              className="gap-1.5"
                            >
                              <Pencil className="size-3.5" />
                              Edit
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                >
                                  End Early
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>End Mentorship?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to end this mentorship between{" "}
                                    <strong>{row.student?.StudentName}</strong> and{" "}
                                    <strong>{row.mentor?.MentorName}</strong>? This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleUnassign(row.StudentMentorSID)}
                                  >
                                    End Mentorship
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}

                {/* ASSIGN TAB */}
                {activeTab === "assign" &&
                  pagedUnassignedStudents.map((student) => {
                    const isChecked = selectedStudentSids.includes(student.StudentSID);
                    return (
                      <TableRow
                        key={student.StudentSID}
                        className={`group ${isChecked ? "bg-primary/5" : ""}`}
                      >
                        <TableCell>
                          <input
                            type="checkbox"
                            aria-label={`Select ${student.StudentName}`}
                            checked={isChecked}
                            onChange={() => toggleStudentSelection(student.StudentSID)}
                            className="size-4 rounded border-border accent-amber-500 cursor-pointer"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="font-bold text-sm text-foreground">
                            {student.StudentName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Dept: {student.department?.DepartmentName || "General"}
                          </div>
                        </TableCell>
                        <TableCell className="min-w-[220px]">
                          <div className="flex flex-col gap-2">
                            <ThemedSelect
                              value={formData[student.StudentSID]?.mentorSid || ""}
                              onChange={(val) =>
                                handleInputChange(
                                  student.StudentSID,
                                  "mentorSid",
                                  val,
                                )
                              }
                              options={mentors.map((m) => ({
                                value: m.MentorSID,
                                label: m.MentorName,
                              }))}
                              placeholder="Select Mentor..."
                              searchable
                              searchPlaceholder="Search mentor..."
                              emptyText="No mentors found"
                              ariaLabel={`Select mentor for ${student.StudentName}`}
                              triggerClassName="bg-muted"
                            />
                            <input
                              type="text"
                              maxLength={DESCRIPTION_MAX_LENGTH}
                              value={formData[student.StudentSID]?.description || ""}
                              placeholder="Mentorship description (max 4000 chars)..."
                              className="w-full bg-muted border border-border rounded-lg text-xs py-2 px-3 outline-none focus:ring-2 focus:ring-ring"
                              onChange={(e) =>
                                handleInputChange(
                                  student.StudentSID,
                                  "description",
                                  e.target.value,
                                )
                              }
                            />
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold text-muted-foreground w-10">
                                FROM<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                              </span>
                              <input
                                type="date"
                                className="text-xs bg-muted border border-border rounded-md px-2 py-1 outline-none focus:ring-2 focus:ring-ring"
                                onChange={(e) =>
                                  handleInputChange(
                                    student.StudentSID,
                                    "fromDate",
                                    e.target.value,
                                  )
                                }
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold text-muted-foreground w-10">
                                TO
                              </span>
                              <input
                                type="date"
                                className="text-xs bg-muted border border-border rounded-md px-2 py-1 outline-none focus:ring-2 focus:ring-ring"
                                onChange={(e) =>
                                  handleInputChange(
                                    student.StudentSID,
                                    "toDate",
                                    e.target.value,
                                  )
                                }
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            onClick={() => handleAssign(student.StudentSID)}
                          >
                            Assign
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          )}
          {activeTab === "active" && filteredActiveMappings.length > 0 && (
            <PaginationBar
              currentPage={activePage}
              totalItems={filteredActiveMappings.length}
              pageSize={pageSize}
              itemLabel="mappings"
              onPageChange={setActivePage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setActivePage(1);
                setAssignPage(1);
              }}
            />
          )}
          {activeTab === "assign" && filteredUnassignedStudents.length > 0 && (
            <PaginationBar
              currentPage={assignPage}
              totalItems={filteredUnassignedStudents.length}
              pageSize={pageSize}
              itemLabel="students"
              onPageChange={setAssignPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setActivePage(1);
                setAssignPage(1);
              }}
            />
          )}
        </div>

        {/* Edit Mentorship Dates Modal */}
        {editingMapping && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Edit Mentorship Dates
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {editingMapping.studentName} · {editingMapping.mentorName}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingMapping(null)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Start Date<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <input
                    type="date"
                    value={editingMapping.fromDate}
                    onChange={(e) =>
                      setEditingMapping((prev) =>
                        prev ? { ...prev, fromDate: e.target.value } : null
                      )
                    }
                    className="h-10 w-full rounded-lg border border-border bg-muted px-3 text-sm font-medium outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">
                      End Date (Optional)
                    </label>
                    {editingMapping.toDate && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingMapping((prev) =>
                            prev ? { ...prev, toDate: "" } : null
                          )
                        }
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Clear end date
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    value={editingMapping.toDate}
                    onChange={(e) =>
                      setEditingMapping((prev) =>
                        prev ? { ...prev, toDate: e.target.value } : null
                      )
                    }
                    className="h-10 w-full rounded-lg border border-border bg-muted px-3 text-sm font-medium outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={DESCRIPTION_MAX_LENGTH}
                    value={editingMapping.description}
                    onChange={(e) =>
                      setEditingMapping((prev) =>
                        prev ? { ...prev, description: e.target.value } : null
                      )
                    }
                    placeholder="Mentorship note..."
                    className="h-10 w-full rounded-lg border border-border bg-muted px-3 text-sm font-medium outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingEdit}
                    onClick={() => setEditingMapping(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    disabled={savingEdit}
                    onClick={handleSaveEditDates}
                  >
                    {savingEdit ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

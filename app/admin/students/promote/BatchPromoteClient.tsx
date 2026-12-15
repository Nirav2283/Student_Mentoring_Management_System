"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { DESCRIPTION_MAX_LENGTH } from "@/app/lib/validation";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { EmptyState } from "@/app/components/EmptyState";
import { PaginationBar } from "@/app/components/PaginationBar";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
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
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";

interface ActiveMentorInfo {
  StudentMentorSID: string;
  MentorSID: string;
  MentorName: string;
  Department: string | null;
  FromDate: string;
}

interface StudentRow {
  StudentSID: string;
  StudentName: string;
  EnrollmentNo: string;
  EmailAddress: string | null;
  Department: string;
  CurrentSem: number | null;
  Status: boolean;
  activeMentor: ActiveMentorInfo | null;
}

interface MentorOption {
  MentorSID: string;
  MentorName: string;
  Department: string;
  activeMentees: number;
}

type PromotionAction =
  | "PROMOTE"
  | "SET_SEM"
  | "DEMOTE"
  | "GRADUATE"
  | "REACTIVATE";

type MentorBatchAction = "KEEP" | "END_ONLY" | "REASSIGN";

interface ExecutionSummary {
  totalProcessed: number;
  promotedCount: number;
  demotedCount: number;
  setSemCount: number;
  graduatedCount: number;
  reactivatedCount: number;
  archivedMentorships: number;
  createdMentorships: number;
}

function getTodayInputDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function BatchPromoteClient() {
  const router = useRouter();

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [mentors, setMentors] = useState<MentorOption[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [semesters, setSemesters] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [semesterFilter, setSemesterFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "INACTIVE" | "ALL">(
    "ACTIVE",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Selection
  const [selectedSids, setSelectedSids] = useState<string[]>([]);

  // Academic Progression config
  const [action, setAction] = useState<PromotionAction>("PROMOTE");
  const [targetSem, setTargetSem] = useState<number>(2);
  const [maxSem, setMaxSem] = useState<number>(8);
  const [graduateAtMax, setGraduateAtMax] = useState<boolean>(true);

  // Mentor Re-assignment config
  const [mentorAction, setMentorAction] = useState<MentorBatchAction>("KEEP");
  const [newMentorSid, setNewMentorSid] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>(getTodayInputDate());
  const [toDate, setToDate] = useState<string>("");
  const [description, setDescription] = useState<string>(
    "Batch Semester Promotion Assignment",
  );

  const [lastSummary, setLastSummary] = useState<ExecutionSummary | null>(null);

  const fetchBatchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await trackedFetch("/api/admin/students/promote", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to load batch promotion data.");
        return;
      }
      setStudents(data.students || []);
      setMentors(data.mentors || []);
      setDepartments(data.departments || []);
      setSemesters(data.semesters || []);
    } catch (error) {
      console.error("Failed to fetch promotion data:", error);
      toast.error("Unable to load students and mentors.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBatchData();
  }, [fetchBatchData]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter === "ACTIVE" && !s.Status) return false;
      if (statusFilter === "INACTIVE" && s.Status) return false;
      if (departmentFilter !== "ALL" && s.Department !== departmentFilter) {
        return false;
      }
      if (semesterFilter === "UNSET" && s.CurrentSem !== null) return false;
      if (
        semesterFilter !== "ALL" &&
        semesterFilter !== "UNSET" &&
        String(s.CurrentSem) !== semesterFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${s.StudentName} ${s.EnrollmentNo} ${s.EmailAddress || ""} ${s.Department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, statusFilter, departmentFilter, semesterFilter, searchQuery]);

  // Keep selectedSids synced to valid filtered/available SIDs when data reloads
  useEffect(() => {
    const validSet = new Set(students.map((s) => s.StudentSID));
    setSelectedSids((prev) => prev.filter((sid) => validSet.has(sid)));
  }, [students]);

  const filteredSidSet = useMemo(
    () => new Set(filteredStudents.map((s) => s.StudentSID)),
    [filteredStudents],
  );

  const selectedFilteredCount = useMemo(
    () => selectedSids.filter((sid) => filteredSidSet.has(sid)).length,
    [selectedSids, filteredSidSet],
  );

  const allFilteredSelected =
    filteredStudents.length > 0 &&
    selectedFilteredCount === filteredStudents.length;

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedSids((prev) => prev.filter((sid) => !filteredSidSet.has(sid)));
    } else {
      setSelectedSids((prev) =>
        Array.from(new Set([...prev, ...filteredStudents.map((s) => s.StudentSID)])),
      );
    }
  };

  const toggleStudent = (studentSid: string) => {
    setSelectedSids((prev) =>
      prev.includes(studentSid)
        ? prev.filter((sid) => sid !== studentSid)
        : [...prev, studentSid],
    );
  };

  const selectedStudents = useMemo(() => {
    const selectedSet = new Set(selectedSids);
    return students.filter((s) => selectedSet.has(s.StudentSID));
  }, [students, selectedSids]);

  const getStudentOutcomePreview = useCallback(
    (s: StudentRow) => {
      const curSem = s.CurrentSem ?? 0;

      if (action === "PROMOTE") {
        if (graduateAtMax && curSem >= maxSem) {
          return {
            semLabel: `Sem ${curSem} -> Graduated`,
            willGraduate: true,
            variant: "warning" as const,
          };
        }
        const nextSem = Math.min(curSem + 1, 12);
        return {
          semLabel: `${curSem ? `Sem ${curSem}` : "Unset"} -> Sem ${nextSem}`,
          willGraduate: false,
          variant: "success" as const,
        };
      }

      if (action === "DEMOTE") {
        const prevSem = curSem > 1 ? curSem - 1 : 1;
        return {
          semLabel: `Sem ${curSem || 1} -> Sem ${prevSem}`,
          willGraduate: false,
          variant: "secondary" as const,
        };
      }

      if (action === "SET_SEM") {
        return {
          semLabel: `${curSem ? `Sem ${curSem}` : "Unset"} -> Sem ${targetSem}`,
          willGraduate: false,
          variant: "success" as const,
        };
      }

      if (action === "GRADUATE") {
        return {
          semLabel: `${curSem ? `Sem ${curSem}` : "Unset"} -> Graduated`,
          willGraduate: true,
          variant: "warning" as const,
        };
      }

      return {
        semLabel: `Sem ${curSem || 1} (Reactivate)`,
        willGraduate: false,
        variant: "success" as const,
      };
    },
    [action, graduateAtMax, maxSem, targetSem],
  );

  const selectedMentorObj = useMemo(
    () => mentors.find((m) => m.MentorSID === newMentorSid) || null,
    [mentors, newMentorSid],
  );

  const previewCounts = useMemo(() => {
    let graduating = 0;
    let advancing = 0;
    let endingMentors = 0;
    let assigningMentors = 0;

    for (const s of selectedStudents) {
      const outcome = getStudentOutcomePreview(s);
      if (outcome.willGraduate) {
        graduating += 1;
        if (s.activeMentor) endingMentors += 1;
      } else {
        advancing += 1;
        if (mentorAction === "END_ONLY" && s.activeMentor) endingMentors += 1;
        if (mentorAction === "REASSIGN") {
          if (s.activeMentor) endingMentors += 1;
          assigningMentors += 1;
        }
      }
    }

    return { graduating, advancing, endingMentors, assigningMentors };
  }, [selectedStudents, getStudentOutcomePreview, mentorAction]);

  const canSubmit =
    selectedSids.length > 0 &&
    !submitting &&
    (mentorAction !== "REASSIGN" ||
      (Boolean(newMentorSid) && Boolean(fromDate)));

  const handleExecute = async () => {
    if (!canSubmit) return;

    if (mentorAction === "REASSIGN" && toDate && toDate <= fromDate) {
      toast.warning("End Date must be after Start Date.");
      return;
    }

    if (mentorAction === "REASSIGN" && description.trim().length > DESCRIPTION_MAX_LENGTH) {
      toast.warning(`Description must not exceed ${DESCRIPTION_MAX_LENGTH} characters.`);
      return;
    }

    try {
      setSubmitting(true);
      const res = await trackedFetch("/api/admin/students/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentSids: selectedSids,
          action,
          targetSem: action === "SET_SEM" ? targetSem : undefined,
          maxSem,
          graduateAtMax,
          mentorAction,
          newMentorSid:
            mentorAction === "REASSIGN" && newMentorSid
              ? newMentorSid
              : null,
          fromDate: mentorAction === "REASSIGN" ? fromDate : undefined,
          toDate:
            mentorAction === "REASSIGN" && toDate ? toDate : null,
          description:
            mentorAction === "REASSIGN" ? description : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Batch promotion failed.");
        return;
      }

      setLastSummary(data.summary);
      setSelectedSids([]);
      toast.success(data.message || "Batch promotion completed!");
      await fetchBatchData();
      router.refresh();
    } catch (error) {
      console.error("Failed to execute batch promotion:", error);
      toast.error("An unexpected error occurred during batch promotion.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="size-7 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading student cohorts and mentors...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/admin/students">
              <Button variant="ghost" size="sm" className="gap-1.5 px-2 h-8 text-muted-foreground">
                <ArrowLeft className="size-4" />
                Back to Students
              </Button>
            </Link>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground flex items-center gap-2.5">
            <GraduationCap className="size-7 text-primary" />
            Semester Promotion &amp; Batch Re-assignment
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Promote an entire semester batch, mark graduating cohorts, and
            archive or re-assign mentor pairings in one atomic step.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchBatchData}
          className="gap-2 self-start sm:self-auto"
        >
          <RefreshCw className="size-4" />
          Refresh
        </Button>
      </div>

      {/* Execution Summary Banner */}
      {lastSummary && (
        <Card className="border-emerald-300 bg-emerald-50/70">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="size-5 text-emerald-600 mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-bold text-emerald-950">
                  Batch update completed across {lastSummary.totalProcessed} student(s)
                </p>
                <p className="text-emerald-800 text-xs mt-0.5">
                  Promoted: {lastSummary.promotedCount} · Graduated:{" "}
                  {lastSummary.graduatedCount} · Set/Adjusted:{" "}
                  {lastSummary.setSemCount + lastSummary.demotedCount + lastSummary.reactivatedCount}{" "}
                  · Archived Mentorships: {lastSummary.archivedMentorships} ·
                  New Mentor Assignments: {lastSummary.createdMentorships}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs self-end sm:self-center"
              onClick={() => setLastSummary(null)}
            >
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Configuration Row: Academic Action + Mentor Batch Re-assignment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Academic Progression */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              1. Semester Progression Rule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  id: "PROMOTE" as const,
                  title: "Promote (+1 Sem)",
                  desc: "Advance CurrentSem by 1",
                },
                {
                  id: "SET_SEM" as const,
                  title: "Set Semester",
                  desc: "Move batch to a specific sem",
                },
                {
                  id: "DEMOTE" as const,
                  title: "Step Back (-1 Sem)",
                  desc: "Undo accidental promotion",
                },
                {
                  id: "GRADUATE" as const,
                  title: "Mark Graduated",
                  desc: "Set Inactive & end mentorships",
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAction(opt.id)}
                  className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                    action === opt.id
                      ? "border-primary bg-primary/10 shadow-xs"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <div className="font-bold text-sm text-foreground">
                    {opt.title}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setAction("REACTIVATE")}
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                  action === "REACTIVATE"
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                Re-activate Graduated / Inactive Batch
              </button>
            </div>

            {action === "PROMOTE" && (
              <div className="rounded-xl bg-muted/50 border border-border p-3.5 space-y-3">
                <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={graduateAtMax}
                    onChange={(e) => setGraduateAtMax(e.target.checked)}
                    className="mt-0.5 size-4 rounded border-border accent-amber-500"
                  />
                  <span>
                    <span className="font-semibold text-foreground block">
                      Auto-graduate students at final semester
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Students at or above Max Sem become Inactive (Graduated)
                      and their active mentorships close cleanly.
                    </span>
                  </span>
                </label>

                {graduateAtMax && (
                  <div className="flex items-center gap-3 pl-6">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Max Semester:
                    </span>
                    <div className="w-36">
                      <ThemedSelect
                        value={String(maxSem)}
                        onChange={(val) => setMaxSem(Number(val))}
                        triggerClassName="bg-background py-1.5 text-xs font-semibold"
                        options={[4, 6, 8, 10].map((sem) => ({
                          value: String(sem),
                          label: `Semester ${sem}`,
                        }))}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {action === "SET_SEM" && (
              <div className="rounded-xl bg-muted/50 border border-border p-3.5 flex items-center gap-3">
                <span className="text-xs font-semibold text-muted-foreground">
                  Move selected students to:
                </span>
                <div className="w-40">
                  <ThemedSelect
                    value={String(targetSem)}
                    onChange={(val) => setTargetSem(Number(val))}
                    triggerClassName="bg-background py-1.5 text-xs font-semibold"
                    options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => ({
                      value: String(sem),
                      label: `Semester ${sem}`,
                    }))}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Card 2: Mentor Batch Re-assignment */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <UserCheck className="size-4 text-primary" />
              2. Mentor Pairing Action
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-2">
              {[
                {
                  id: "KEEP" as const,
                  title: "Keep Current Mentor Pairings",
                  desc: "Promoted students continue with their existing mentors.",
                },
                {
                  id: "END_ONLY" as const,
                  title: "Archive Current Mentorships Only",
                  desc: "Closes active student-mentor records (sets ToDate) without assigning new ones.",
                },
                {
                  id: "REASSIGN" as const,
                  title: "Archive Old & Batch Assign New Mentor",
                  desc: "Ends active pairings and assigns all promoted students to one selected mentor.",
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMentorAction(opt.id)}
                  className={`text-left rounded-xl border px-3.5 py-2.5 transition-all cursor-pointer ${
                    mentorAction === opt.id
                      ? "border-primary bg-primary/10 shadow-xs"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <div className="font-bold text-sm text-foreground">
                    {opt.title}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>

            {mentorAction === "REASSIGN" && (
              <div className="rounded-xl bg-muted/50 border border-border p-3.5 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1">
                    New Mentor for Batch<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <ThemedSelect
                    value={newMentorSid}
                    onChange={(val) => setNewMentorSid(val)}
                    placeholder="Select Mentor..."
                    searchable
                    searchPlaceholder="Search mentor by name or department..."
                    emptyText="No mentors found"
                    triggerClassName="bg-background py-2"
                    options={[
                      { value: "", label: "Select Mentor..." },
                      ...mentors.map((m) => ({
                        value: m.MentorSID,
                        label: `${m.MentorName} (${m.Department} · ${m.activeMentees} active)`,
                      })),
                    ]}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-muted-foreground mb-1">
                      Start Date<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                    </label>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted-foreground mb-1">
                      End Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-muted-foreground">
                      Batch Note / Description
                    </label>
                    <span className="text-[11px] text-muted-foreground">
                      {description.length} / {DESCRIPTION_MAX_LENGTH}
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={DESCRIPTION_MAX_LENGTH}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Sem 6 Batch Assignment"
                    className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filter & Cohort Selection Table */}
      <Card>
        <CardContent className="p-4 space-y-4">
          {/* Filter Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name or enrollment..."
                  className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm"
                />
              </div>

              <ThemedSelect
                value={departmentFilter}
                onChange={(val) => setDepartmentFilter(val)}
                placeholder="All Departments"
                searchable
                searchPlaceholder="Search department..."
                emptyText="No departments found"
                triggerClassName="bg-background py-2"
                options={[
                  { value: "ALL", label: "All Departments" },
                  ...departments.map((dept) => ({
                    value: dept,
                    label: dept,
                  })),
                ]}
              />

              <ThemedSelect
                value={semesterFilter}
                onChange={(val) => setSemesterFilter(val)}
                triggerClassName="bg-background py-2"
                options={[
                  { value: "ALL", label: "All Semesters" },
                  ...semesters.map((sem) => ({
                    value: String(sem),
                    label: `Semester ${sem}`,
                  })),
                  { value: "UNSET", label: "Semester Unset" },
                ]}
              />

              <ThemedSelect
                value={statusFilter}
                onChange={(val) =>
                  setStatusFilter(val as "ACTIVE" | "INACTIVE" | "ALL")
                }
                triggerClassName="bg-background py-2"
                options={[
                  { value: "ACTIVE", label: "Active Students" },
                  { value: "INACTIVE", label: "Graduated / Inactive" },
                  { value: "ALL", label: "All Statuses" },
                ]}
              />
            </div>

            {/* Action CTA + Confirmation Dialog */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Users className="size-4" />
                {selectedSids.length} selected ({filteredStudents.length} shown)
              </span>

              {selectedSids.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedSids([])}
                  className="text-xs h-9"
                >
                  Clear
                </Button>
              )}

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    disabled={!canSubmit}
                    className="gap-2 font-bold"
                  >
                    {submitting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <GraduationCap className="size-4" />
                    )}
                    Apply to {selectedSids.length} Student
                    {selectedSids.length === 1 ? "" : "s"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Confirm Batch Update ({selectedSids.length} Students)
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                      <div className="space-y-2 text-sm text-muted-foreground pt-1">
                        <p>
                          Please review the impact before updating records in
                          your college:
                        </p>
                        <ul className="list-disc pl-5 space-y-1 text-foreground font-medium">
                          {previewCounts.advancing > 0 && (
                            <li>
                              {previewCounts.advancing} student(s) updated (
                              {action === "PROMOTE"
                                ? "+1 Semester"
                                : action === "SET_SEM"
                                  ? `Set to Sem ${targetSem}`
                                  : action === "DEMOTE"
                                    ? "-1 Semester"
                                    : "Reactivated"}
                              )
                            </li>
                          )}
                          {previewCounts.graduating > 0 && (
                            <li>
                              {previewCounts.graduating} student(s) marked
                              Graduated / Inactive
                            </li>
                          )}
                          {previewCounts.endingMentors > 0 && (
                            <li>
                              {previewCounts.endingMentors} active mentorship
                              record(s) will be archived
                            </li>
                          )}
                          {mentorAction === "REASSIGN" && selectedMentorObj && (
                            <li>
                              {previewCounts.assigningMentors} student(s) will be
                              assigned to{" "}
                              <strong>{selectedMentorObj.MentorName}</strong>
                            </li>
                          )}
                        </ul>
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleExecute}>
                      Confirm &amp; Apply
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          {/* Preview Table */}
          <div className="rounded-xl border border-border overflow-hidden">
            {filteredStudents.length === 0 ? (
              <EmptyState
                icon={<GraduationCap className="size-6" />}
                title={
                  students.length === 0
                    ? "No students available"
                    : "No students match the selected filters"
                }
                description={
                  students.length === 0
                    ? "Add students to your college directory before running batch promotions."
                    : "Adjust your search query, department, semester, or status filter to see matching students."
                }
              />
            ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12">
                    <input
                      type="checkbox"
                      aria-label="Select all filtered students"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                      className="size-4 rounded border-border accent-amber-500 cursor-pointer"
                    />
                  </TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Semester Preview</TableHead>
                  <TableHead>Mentor Transition Preview</TableHead>
                  <TableHead>Current Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents
                  .slice(
                    (Math.min(page, Math.max(1, Math.ceil(filteredStudents.length / pageSize))) - 1) * pageSize,
                    Math.min(page, Math.max(1, Math.ceil(filteredStudents.length / pageSize))) * pageSize
                  )
                  .map((student) => {
                    const isSelected = selectedSids.includes(student.StudentSID);
                    const outcome = getStudentOutcomePreview(student);

                    let mentorPreview = student.activeMentor
                      ? student.activeMentor.MentorName
                      : "Unassigned";
                    if (isSelected) {
                      if (outcome.willGraduate || mentorAction === "END_ONLY") {
                        mentorPreview = student.activeMentor
                          ? `${student.activeMentor.MentorName} -> Archived`
                          : "Unassigned";
                      } else if (
                        mentorAction === "REASSIGN" &&
                        selectedMentorObj
                      ) {
                        mentorPreview = `${student.activeMentor?.MentorName || "None"} -> ${selectedMentorObj.MentorName}`;
                      }
                    }

                    return (
                      <TableRow
                        key={student.StudentSID}
                        className={
                          isSelected
                            ? "bg-primary/5 hover:bg-primary/10"
                            : "hover:bg-muted/40"
                        }
                      >
                        <TableCell>
                          <input
                            type="checkbox"
                            aria-label={`Select ${student.StudentName}`}
                            checked={isSelected}
                            onChange={() => toggleStudent(student.StudentSID)}
                            className="size-4 rounded border-border accent-amber-500 cursor-pointer"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="font-bold text-sm text-foreground">
                            {student.StudentName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {student.EnrollmentNo}
                            {student.EmailAddress
                              ? ` · ${student.EmailAddress}`
                              : ""}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm font-medium">
                          {student.Department}
                        </TableCell>
                        <TableCell>
                          {isSelected ? (
                            <Badge variant={outcome.variant}>
                              {outcome.semLabel}
                            </Badge>
                          ) : (
                            <Badge variant="outline">
                              {student.CurrentSem
                                ? `Sem ${student.CurrentSem}`
                                : "Unset"}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-foreground">
                            {isSelected &&
                            (mentorAction !== "KEEP" || outcome.willGraduate) ? (
                              <span className="font-semibold inline-flex items-center gap-1 text-primary">
                                {mentorPreview.includes("->") ? (
                                  <>
                                    <span className="text-muted-foreground font-normal">
                                      {mentorPreview.split("->")[0].trim()}
                                    </span>
                                    <ArrowRight className="size-3.5 shrink-0" />
                                    <span>
                                      {mentorPreview.split("->")[1].trim()}
                                    </span>
                                  </>
                                ) : (
                                  mentorPreview
                                )}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">
                                {mentorPreview}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {student.Status ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge variant="warning">Graduated / Inactive</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
            )}
            {filteredStudents.length > 0 && (
              <PaginationBar
                currentPage={Math.min(page, Math.max(1, Math.ceil(filteredStudents.length / pageSize)))}
                totalItems={filteredStudents.length}
                pageSize={pageSize}
                itemLabel="students"
                onPageChange={(nextPage) => setPage(nextPage)}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                }}
              />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Eye, Users, X, MessageCircle } from "lucide-react";
import { buildStudentReminderMessage, buildWhatsAppUrl } from "@/app/lib/whatsapp";
import { Card, CardContent } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/app/components/ui/table";
import { EmptyState } from "@/app/components/EmptyState";
import { PaginationBar } from "@/app/components/PaginationBar";
import { ThemedSelect } from "@/app/components/ui/themed-select";

export interface MentorAssignedStudent {
  StudentSID: string;
  StudentName: string;
  EnrollmentNo: string;
  MobileNo?: string | null;
  Department: string | null;
  InstituteCode?: string | null;
  InstituteName?: string | null;
  DegreeName?: string | null;
  CurrentSem: number | null;
  pairingStatus: "ACTIVE" | "UPCOMING";
  fromDate: string;
  toDate?: string | null;
  mentoringStatus: "UPCOMING" | "PENDING" | "CONDUCTED";
  nextMentoringDate: string | null;
  profileImageUrl?: string | null;
}

function getInitials(name: string): string {
  if (!name) return "S";
  return name
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

export default function MentorStudentsClient({
  students,
  mentorName,
}: {
  students: MentorAssignedStudent[];
  mentorName: string;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (s.Department?.trim()) {
        set.add(s.Department.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      if (
        departmentFilter !== "ALL" &&
        (student.Department || "").trim() !== departmentFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        student.StudentName.toLowerCase().includes(q) ||
        student.EnrollmentNo.toLowerCase().includes(q) ||
        (student.Department || "").toLowerCase().includes(q) ||
        (student.InstituteCode || "").toLowerCase().includes(q) ||
        (student.InstituteName || "").toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, departmentFilter]);

  const hasActiveFilter =
    searchQuery.trim() !== "" || departmentFilter !== "ALL";

  const clearFilters = () => {
    setSearchQuery("");
    setDepartmentFilter("ALL");
  };

  return (
    <div className="min-h-screen p-8 animate-fade-in">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Page Heading */}
        <header className="flex items-end justify-between mb-2">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-foreground">
              My Students
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage and monitor your {students.length} assigned students
            </p>
          </div>
          <Badge variant="secondary" className="text-sm px-4 py-2">
            <span className="text-primary font-bold">{students.length}</span>
            <span className="text-muted-foreground ml-1">Total Active</span>
          </Badge>
        </header>

        {/* Search and Department Filter Bar */}
        {students.length > 0 && (
          <Card>
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  className="pl-10 pr-9"
                  placeholder="Search by name, enrollment number, or department..."
                  type="text"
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

              <div className="flex items-center gap-2">
                <div className="w-52">
                  <ThemedSelect
                    ariaLabel="Filter by department"
                    value={departmentFilter}
                    onChange={(val) => setDepartmentFilter(val)}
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
                    triggerClassName="py-2.5"
                  />
                </div>

                {hasActiveFilter && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={clearFilters}
                    className="gap-1.5"
                  >
                    <X className="size-3.5" />
                    Reset
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Student Table */}
        <Card>
          {students.length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title="No assigned students yet"
              description="Once an administrator assigns students to you, they will appear here."
            />
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title="No matching students found"
              description="Try a different name, enrollment number, or department filter."
              action={
                <Button variant="outline" onClick={clearFilters}>
                  Clear Filters
                </Button>
              }
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Student Name</TableHead>
                    <TableHead>Enrollment Number</TableHead>
                    <TableHead>Institute</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Current Semester</TableHead>
                    <TableHead>Pairing Status</TableHead>
                    <TableHead>Mentoring Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents
                    .slice(
                      (Math.min(page, Math.max(1, Math.ceil(filteredStudents.length / pageSize))) - 1) * pageSize,
                      Math.min(page, Math.max(1, Math.ceil(filteredStudents.length / pageSize))) * pageSize
                    )
                    .map((student) => (
                    <TableRow key={student.StudentSID} className="group">
                      <TableCell>
                        <div className="flex items-center gap-4">
                          <ProfileAvatar
                            name={student.StudentName}
                            src={student.profileImageUrl}
                            size="sm"
                          />
                          <span className="text-sm font-bold text-foreground">
                            {student.StudentName}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-muted-foreground">
                        {student.EnrollmentNo}
                      </TableCell>
                      <TableCell>
                        {student.InstituteCode ? (
                          <div className="flex flex-col items-start gap-0.5" title={student.InstituteName || student.InstituteCode}>
                            <Badge variant="secondary" className="font-bold">
                              {student.InstituteCode}
                            </Badge>
                            {student.DegreeName && (
                              <span className="text-[11px] text-muted-foreground">
                                {student.DegreeName}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {student.Department || "General"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground font-medium">
                        {student.CurrentSem ?? "-"}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <Badge
                            variant={
                              student.pairingStatus === "UPCOMING"
                                ? "secondary"
                                : "success"
                            }
                          >
                            {student.pairingStatus === "UPCOMING"
                              ? "Upcoming"
                              : "Active"}
                          </Badge>
                          {student.pairingStatus === "UPCOMING" && (
                            <span className="text-[11px] text-muted-foreground">
                              Starts: {new Date(student.fromDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {student.mentoringStatus === "UPCOMING" ? (
                          <Badge variant="outline">Not Started</Badge>
                        ) : student.mentoringStatus === "PENDING" ? (
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant="warning">Pending</Badge>
                            {student.nextMentoringDate && (
                              <span className="text-[11px] text-muted-foreground">
                                Next: {new Date(student.nextMentoringDate).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant="success">Conducted</Badge>
                            <span className="text-[11px] text-muted-foreground">
                              Next:{" "}
                              {student.nextMentoringDate
                                ? new Date(student.nextMentoringDate).toLocaleDateString()
                                : "Not scheduled"}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {student.pairingStatus === "ACTIVE" &&
                            (() => {
                              const waUrl = buildWhatsAppUrl(
                                student.MobileNo,
                                buildStudentReminderMessage({
                                  studentName: student.StudentName,
                                  mentorName,
                                  meetingDate:
                                    student.mentoringStatus === "CONDUCTED"
                                      ? student.nextMentoringDate
                                      : null,
                                  pairingEndDate: student.toDate ?? null,
                                  isPendingReminder:
                                    student.mentoringStatus === "PENDING",
                                })
                              );
                              return waUrl ? (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Connect with ${student.StudentName} on WhatsApp`}
                                  className="inline-flex items-center gap-1 rounded-md border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                                >
                                  <MessageCircle className="size-3.5" />
                                  WhatsApp
                                </a>
                              ) : null;
                            })()}
                          <Link href={`/mentor/students/${student.StudentSID}`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="View Details"
                            >
                              <Eye className="size-4" />
                            </Button>
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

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
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

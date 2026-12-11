"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Eye, Users, X, ChevronDown } from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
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

export interface MentorAssignedStudent {
  StudentID: number;
  StudentName: string;
  EnrollmentNo: string;
  Department: string | null;
  CurrentSem: number | null;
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
}: {
  students: MentorAssignedStudent[];
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");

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
        (student.Department || "").toLowerCase().includes(q)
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
                <div className="relative">
                  <select
                    aria-label="Filter by department"
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="appearance-none pl-3 pr-9 py-2.5 rounded-lg border border-border bg-card text-sm text-foreground focus:ring-2 focus:ring-ring outline-none cursor-pointer"
                  >
                    <option value="ALL">All Departments</option>
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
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
                  <TableRow className="bg-muted">
                    <TableHead>Student Name</TableHead>
                    <TableHead>Enrollment Number</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Current Semester</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.map((student) => (
                    <TableRow key={student.StudentID} className="group">
                      <TableCell>
                        <div className="flex items-center gap-4">
                          <Avatar className="size-9">
                            <AvatarFallback className="text-xs font-bold">
                              {getInitials(student.StudentName)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-bold text-foreground">
                            {student.StudentName}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-muted-foreground">
                        {student.EnrollmentNo}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {student.Department || "General"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground font-medium">
                        {student.CurrentSem ?? "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Link href={`/mentor/students/${student.StudentID}`}>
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

              <div className="px-6 py-4 border-t border-border flex items-center justify-between">
                <p className="text-sm text-muted-foreground font-medium">
                  Showing{" "}
                  <span className="text-foreground">
                    {filteredStudents.length}
                  </span>{" "}
                  of <span className="text-foreground">{students.length}</span>{" "}
                  students
                </p>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

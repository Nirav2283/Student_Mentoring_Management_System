"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { Users, UserCheck } from "lucide-react";
import { EmptyState } from "@/app/components/EmptyState";
import { PaginationBar } from "@/app/components/PaginationBar";
import { ThemedSelect } from "@/app/components/ui/themed-select";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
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
  MentorshipAssignmentSchema,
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

const MentorshipManager = () => {
  const [activeTab, setActiveTab] = useState("active");
  const [activeMappings, setActiveMappings] = useState<any[]>([]);
  const [unassignedStudents, setUnassignedStudents] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePage, setActivePage] = useState(1);
  const [assignPage, setAssignPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formData, setFormData] = useState<{ [key: number]: any }>({});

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
    studentId: number,
    field: string,
    value: string,
  ) => {
    setFormData((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }));
  };

  const handleAssign = async (studentId: number, collegeId: number) => {
    const data = formData[studentId];

    const parsed = MentorshipAssignmentSchema.safeParse({
      studentId,
      mentorId: data?.mentorId,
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
        body: JSON.stringify({
          ...parsed.data,
          collegeId,
        }),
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

  if (loading) {
    return (
      <div className="p-10 text-center font-bold text-primary">
        Loading mentorship data...
      </div>
    );
  }

  const handleUnassign = async (studentmentorid: number) => {
    try {
      const response = await trackedFetch("/api/mentorship", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentMentorId: studentmentorid }),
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

        {/* Table Container */}
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          {activeTab === "active" && activeMappings.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="size-6" />}
              title="No active mentorship mappings"
              description="There are currently no students paired with mentors. Switch to the 'Assign New' tab to create pairings."
            />
          ) : activeTab === "assign" && unassignedStudents.length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title="All students are assigned"
              description="Every active student currently has a mentor assigned, or no students have been added yet."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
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
                  activeMappings
                    .slice((activePage - 1) * pageSize, activePage * pageSize)
                    .map((row, idx) => (
                      <TableRow key={idx} className="group">
                        <TableCell>
                          <div className="flex items-center gap-4">
                            <Avatar>
                              <AvatarFallback>
                                {row.student?.StudentName?.charAt(0).toUpperCase() || "S"}
                              </AvatarFallback>
                            </Avatar>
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
                                  onClick={() => handleUnassign(row.StudentMentorID)}
                                >
                                  End Mentorship
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}

                {/* ASSIGN TAB */}
                {activeTab === "assign" &&
                  unassignedStudents
                    .slice((assignPage - 1) * pageSize, assignPage * pageSize)
                    .map((student) => (
                      <TableRow key={student.StudentID} className="group">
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
                              value={formData[student.StudentID]?.mentorId || ""}
                              onChange={(val) =>
                                handleInputChange(
                                  student.StudentID,
                                  "mentorId",
                                  val,
                                )
                              }
                              options={mentors.map((m) => ({
                                value: String(m.MentorID),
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
                              value={formData[student.StudentID]?.description || ""}
                              placeholder="Mentorship description (max 4000 chars)..."
                              className="w-full bg-muted border border-border rounded-lg text-xs py-2 px-3 outline-none focus:ring-2 focus:ring-ring"
                              onChange={(e) =>
                                handleInputChange(
                                  student.StudentID,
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
                                    student.StudentID,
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
                                    student.StudentID,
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
                            onClick={() =>
                              handleAssign(student.StudentID, student.CollegeID)
                            }
                          >
                            Assign
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          )}
          {activeTab === "active" && activeMappings.length > 0 && (
            <PaginationBar
              currentPage={activePage}
              totalItems={activeMappings.length}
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
          {activeTab === "assign" && unassignedStudents.length > 0 && (
            <PaginationBar
              currentPage={assignPage}
              totalItems={unassignedStudents.length}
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
      </main>
    </div>
  );
};

export default MentorshipManager;

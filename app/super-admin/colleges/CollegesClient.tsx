"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Building2,
  GraduationCap,
  Users,
  Search,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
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
import { trackedFetch } from "@/app/lib/trackedFetch";

export interface CollegeRow {
  CollegeSID: string;
  CollegeName: string;
  CollegeCode: string;
  IsActive: boolean;
  SubscriptionStatus: string;
  studentCount: number;
  mentorCount: number;
}

export function CollegesClient({
  initialColleges,
}: {
  initialColleges: CollegeRow[];
}) {
  const router = useRouter();
  const [colleges, setColleges] = useState<CollegeRow[]>(initialColleges);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [updatingSid, setUpdatingSid] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return colleges;
    return colleges.filter(
      (c) =>
        c.CollegeName.toLowerCase().includes(q) ||
        c.CollegeCode.toLowerCase().includes(q) ||
        c.SubscriptionStatus.toLowerCase().includes(q)
    );
  }, [colleges, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  const toggleStatus = async (college: CollegeRow) => {
    setUpdatingSid(college.CollegeSID);
    try {
      const res = await trackedFetch(
        `/api/super-admin/colleges/${college.CollegeSID}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ IsActive: !college.IsActive }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to update college status");
        return;
      }
      setColleges((prev) =>
        prev.map((c) =>
          c.CollegeSID === college.CollegeSID ? data.college : c
        )
      );
      toast.success(data.message || "College status updated");
      router.refresh();
    } catch {
      toast.error("Failed to update college status. Please try again.");
    } finally {
      setUpdatingSid(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-foreground">
          College Management
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          View all registered colleges, student &amp; mentor counts, and manage active status.
        </p>
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="p-4 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              className="pl-10 pr-9"
              placeholder="Search by college name, code, or plan status..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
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

      {/* Colleges Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Building2 className="size-8" />}
            title={
              searchQuery ? "No matching colleges found" : "No colleges registered yet"
            }
            description={
              searchQuery
                ? `No colleges matched "${searchQuery}".`
                : "Registered colleges will appear here automatically."
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>College</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Mentors</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((college) => (
                  <TableRow key={college.CollegeSID}>
                    <TableCell>
                      <Badge variant="outline" className="font-bold">
                        {college.CollegeCode}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="font-bold text-foreground">
                        {college.CollegeName}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
                        <GraduationCap className="size-4 text-muted-foreground" />
                        {college.studentCount.toLocaleString()}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
                        <Users className="size-4 text-muted-foreground" />
                        {college.mentorCount.toLocaleString()}
                      </div>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        disabled={updatingSid === college.CollegeSID}
                        onClick={() => toggleStatus(college)}
                        title="Click to toggle college status"
                        className="cursor-pointer disabled:opacity-50"
                      >
                        <Badge variant={college.IsActive ? "success" : "warning"}>
                          {college.IsActive ? "Active" : "Inactive"}
                        </Badge>
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="p-4 border-t border-border">
              <PaginationBar
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={filtered.length}
                itemLabel="colleges"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

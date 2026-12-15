"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import { UserX } from "lucide-react";
import { PaginationBar } from "@/app/components/PaginationBar";

export interface MentorStatusItem {
  MentorSID: string;
  MentorName: string;
  departmentName: string | null;
  activeMentees: number;
  sessionsThisMonth: number;
  profileImageUrl?: string | null;
}

interface CurrentMentorStatusCardProps {
  mentors: MentorStatusItem[];
}

export default function CurrentMentorStatusCard({
  mentors,
}: CurrentMentorStatusCardProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  if (mentors.length === 0) {
    return (
      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Current Mentor Status</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center">
          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
            <UserX className="size-5" />
          </div>
          <p className="text-sm font-semibold text-muted-foreground">No mentor Found</p>
        </CardContent>
      </Card>
    );
  }

  const totalPages = Math.max(1, Math.ceil(mentors.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedMentors = mentors.slice(startIdx, startIdx + pageSize);

  return (
    <Card>
      <CardHeader className="border-b border-border">
        <CardTitle>Current Mentor Status</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y divide-border">
          {paginatedMentors.map((mentor) => (
            <div
              key={mentor.MentorSID}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <ProfileAvatar
                  name={mentor.MentorName}
                  src={mentor.profileImageUrl}
                />
                <div>
                  <p className="text-sm font-bold">{mentor.MentorName}</p>
                  <p className="text-xs text-muted-foreground">
                    {mentor.departmentName?.toUpperCase() || "GENERAL"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {mentor.activeMentees === 0 ? (
                  <Badge variant="outline">Unassigned</Badge>
                ) : (
                  <Badge variant="secondary">
                    {mentor.activeMentees}{" "}
                    {mentor.activeMentees === 1 ? "mentee" : "mentees"}
                  </Badge>
                )}
                <Badge variant={mentor.sessionsThisMonth > 0 ? "success" : "outline"}>
                  {mentor.sessionsThisMonth}{" "}
                  {mentor.sessionsThisMonth === 1 ? "session" : "sessions"} this month
                </Badge>
              </div>
            </div>
          ))}
        </div>

        <PaginationBar
          currentPage={safePage}
          totalItems={mentors.length}
          pageSize={pageSize}
          itemLabel="mentors"
          onPageChange={(nextPage) => setPage(nextPage)}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      </CardContent>
    </Card>
  );
}

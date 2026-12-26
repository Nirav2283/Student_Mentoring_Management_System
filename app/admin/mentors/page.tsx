import React from "react";
import Link from "next/link";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { getCollegeEntitlements } from "@/app/lib/planEntitlements";
import {
  buildLimitExceededMessage,
  isLimitReached,
  formatLimitLabel,
} from "@/app/lib/entitlementTypes";
import { GuardedAddButton } from "@/app/components/LimitReachedModal";
import { redirect } from "next/navigation";
import Search from "@/app/ui/Search";
import DeleteMentorButton from "./DeleteMentorButton";
import { Card, CardContent } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/app/components/ui/table";
import { UserPlus, Eye, Pencil, Mail, Phone, Users, Upload } from "lucide-react";
import { EmptyState } from "@/app/components/EmptyState";
import { PaginationBar } from "@/app/components/PaginationBar";
import { AccountStatusCodeById } from "@/app/lib/schemaCodes";

const ALLOWED_PAGE_SIZES = [5, 10, 15, 20, 30] as const;

export default async function MentorListPage(props: {
  searchParams?: Promise<{ query?: string; page?: string; pageSize?: string }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.query || "";
  const parsedSize = Number(searchParams?.pageSize || "10");
  const pageSize = ALLOWED_PAGE_SIZES.includes(parsedSize as (typeof ALLOWED_PAGE_SIZES)[number])
    ? parsedSize
    : 10;
  const parsedPage = Number(searchParams?.page || "1");
  const requestedPage = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const user = await getSessionUser();

  if (!user || user.CollegeID === null) redirect("/login");

  const CollegeID = user.CollegeID;
  const entitlements = await getCollegeEntitlements(CollegeID);
  const mentorLimit = entitlements.limits.maxMentors;
  const mentorCountTotal = entitlements.usage.mentors;
  const mentorLimitReached =
    !entitlements.hasActivePlan ||
    isLimitReached(mentorCountTotal, mentorLimit);
  const mentorLimitMsg = buildLimitExceededMessage({
    resource: "mentors",
    current: mentorCountTotal,
    limit: mentorLimit,
    addCount: 1,
    planName: entitlements.planName,
    hasActivePlan: entitlements.hasActivePlan,
  });

  const whereClause = {
    CollegeID,
    OR: [
      { User: { Name: { contains: query, mode: "insensitive" as const } } },
      { User: { Email: { contains: query, mode: "insensitive" as const } } },
      { Department: { DepartmentName: { contains: query, mode: "insensitive" as const } } },
      ...(query ? [{ MentorSID: { contains: query, mode: "insensitive" as const } }] : []),
    ],
  };

  const totalMentors = await prisma.mentors.count({ where: whereClause });
  const totalPages = Math.max(1, Math.ceil(totalMentors / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const mentors = await prisma.mentors.findMany({
    where: whereClause,
    orderBy: { MentorID: "desc" },
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      MentorSID: true,
      User: {
        select: {
          Name: true,
          Email: true,
          MobileNo: true,
          AccountStatusID: true,
          ProfileImagePath: true,
        },
      },
      Department: {
        select: {
          DepartmentName: true,
          Institute: {
            select: {
              InstituteCode: true,
              InstituteName: true,
              DegreeName: true,
            },
          },
        },
      },
      Education: true,
      CreatedAt: true,
    },
  });

  const signedUrlMap = await createSignedProfileImageUrls(
    mentors.map((m) => m.User.ProfileImagePath)
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Search and Action Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <Search placeholder="Search by Mentor Name, ID, or Email..." />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={mentorLimitReached ? "destructive" : "secondary"}
              className="text-xs px-2.5 py-1 font-semibold"
            >
              {mentorCountTotal.toLocaleString("en-IN")} / {formatLimitLabel(mentorLimit)} mentors
            </Badge>
            {entitlements.features.featCsvImport && (
              <Link href="/admin/mentors/import">
                <Button variant="outline" className="gap-2">
                  <Upload className="size-4" />
                  Import CSV
                </Button>
              </Link>
            )}
            <GuardedAddButton
              href="/admin/mentors/add"
              label="Add Mentor"
              blocked={mentorLimitReached}
              modalTitle="Mentor Limit Reached"
              modalMessage={mentorLimitMsg}
              current={mentorCountTotal}
              limit={mentorLimit}
              planName={entitlements.planName}
            />
          </div>
        </CardContent>
      </Card>

      {/* Mentor Table */}
      <Card>
        {mentors.length === 0 ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title={query ? "No matching mentors found" : "No mentors registered yet"}
            description={
              query
                ? `No mentors matched "${query}". Try searching with a different name, department, or email.`
                : "Add your first faculty mentor to start assigning students and tracking sessions."
            }
            action={
              !query ? (
                <GuardedAddButton
                  href="/admin/mentors/add"
                  label="Add Mentor"
                  blocked={mentorLimitReached}
                  modalTitle="Mentor Limit Reached"
                  modalMessage={mentorLimitMsg}
                  current={mentorCountTotal}
                  limit={mentorLimit}
                  planName={entitlements.planName}
                />
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Mentor Details</TableHead>
                <TableHead>Institute</TableHead>
                <TableHead>Departments</TableHead>
                <TableHead>Contact Info</TableHead>
                <TableHead>Account Status</TableHead>
                <TableHead>Registration Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mentors.map((mentor) => {
                const accountStatus =
                  AccountStatusCodeById[mentor.User.AccountStatusID] ?? "INVITED";
                return (
                  <TableRow key={mentor.MentorSID} className="group">
                    <TableCell>
                      <div className="flex items-center gap-4">
                        <ProfileAvatar
                          name={mentor.User.Name}
                          src={
                            mentor.User.ProfileImagePath
                              ? signedUrlMap[mentor.User.ProfileImagePath]
                              : null
                          }
                        />
                        <div>
                          <div className="text-sm font-bold text-foreground">{mentor.User.Name}</div>

                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {mentor.Department?.Institute ? (
                        <div className="flex flex-col items-start gap-0.5" title={mentor.Department.Institute.InstituteName}>
                          <Badge variant="secondary" className="font-bold">
                            {mentor.Department.Institute.InstituteCode}
                          </Badge>
                          {mentor.Department.Institute.DegreeName && (
                            <span className="text-xs text-muted-foreground">
                              {mentor.Department.Institute.DegreeName}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm text-foreground font-semibold">{mentor.Department?.DepartmentName?.toUpperCase() || "UNASSIGNED"}</div>
                      <div className="text-xs text-muted-foreground max-w-[200px] truncate" title={mentor.Education!}>
                        {mentor.Education!}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Mail className="size-3.5" />{mentor.User.Email}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Phone className="size-3.5" />{mentor.User.MobileNo}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          accountStatus === "ACTIVE"
                            ? "success"
                            : accountStatus === "SUSPENDED"
                              ? "destructive"
                              : "warning"
                        }
                      >
                        {accountStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm text-foreground">
                        {new Date(mentor.CreatedAt!).toLocaleDateString("en-US", {
                          month: "short", day: "numeric", year: "numeric",
                        })}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Link href={`mentors/${mentor.MentorSID}`}>
                          <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground">
                            <Eye className="size-4" />
                          </Button>
                        </Link>
                        <Link href={`/admin/mentors/${mentor.MentorSID}/edit`}>
                          <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground">
                            <Pencil className="size-4" />
                          </Button>
                        </Link>
                        <DeleteMentorButton mentorSid={mentor.MentorSID} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        <PaginationBar
          currentPage={currentPage}
          totalItems={totalMentors}
          pageSize={pageSize}
          itemLabel="mentors"
        />
      </Card>
    </div>
  );
}

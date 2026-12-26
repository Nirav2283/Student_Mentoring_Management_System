import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { getCollegeEntitlements } from "@/app/lib/planEntitlements";
import {
  buildLimitExceededMessage,
  isLimitReached,
  formatLimitLabel,
} from "@/app/lib/entitlementTypes";
import { GuardedAddButton } from "@/app/components/LimitReachedModal";
import DeleteButton from "@/app/ui/DeleteButton";
import { revalidatePath } from "next/cache";
import Search from "@/app/ui/Search";
import { Card, CardContent } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/app/components/ui/table";
import { UserPlus, Eye, Pencil, User, GraduationCap, Users, Upload } from "lucide-react";
import { EmptyState } from "@/app/components/EmptyState";
import { PaginationBar } from "@/app/components/PaginationBar";
import {
  AccountStatusCodeById,
  ActivityStatusIds,
  RoleIds,
  SchemaCodes,
  isValidSID,
} from "@/app/lib/schemaCodes";

const ALLOWED_PAGE_SIZES = [5, 10, 15, 20, 30] as const;

async function deleteStudent(formData: FormData) {
  "use server";
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") return;

  const studentSid = String(formData.get("studentSid") ?? "").trim();
  if (!isValidSID(studentSid, SchemaCodes.Student)) return;

  const student = await prisma.students.findFirst({
    where: { StudentSID: studentSid, CollegeID: user.CollegeID },
    select: { UserID: true },
  });
  if (student) {
    await prisma.users.deleteMany({
      where: {
        UserID: student.UserID,
        CollegeID: user.CollegeID,
        RoleID: RoleIds.STUDENT,
      },
    });
  }
  revalidatePath("/admin/students");
  revalidatePath("/admin/dashboard");
}

export default async function StudentListPage(props: {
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

  if (!user || user.Role !== "ADMIN") redirect("/login");

  const CollegeID = user.CollegeID;
  const entitlements = await getCollegeEntitlements(CollegeID);
  const studentLimit = entitlements.limits.maxStudents;
  const studentCountTotal = entitlements.usage.students;
  const studentLimitReached =
    !entitlements.hasActivePlan ||
    isLimitReached(studentCountTotal, studentLimit);
  const studentLimitMsg = buildLimitExceededMessage({
    resource: "students",
    current: studentCountTotal,
    limit: studentLimit,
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
      { Department: { Institute: { InstituteCode: { contains: query, mode: "insensitive" as const } } } },
      { Department: { Institute: { InstituteName: { contains: query, mode: "insensitive" as const } } } },
      { EnrollmentNo: { contains: query, mode: "insensitive" as const } },
      ...(query ? [{ StudentSID: { contains: query, mode: "insensitive" as const } }] : []),
    ],
  };

  const totalStudents = await prisma.students.count({ where: whereClause });
  const totalPages = Math.max(1, Math.ceil(totalStudents / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const students = await prisma.students.findMany({
    where: whereClause,
    orderBy: { StudentID: "desc" },
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      StudentSID: true,
      ActivityStatusID: true,
      CurrentSem: true,
      User: { select: { Name: true, Email: true, AccountStatusID: true, ProfileImagePath: true } },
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
      StudentMentors: {
        where: { OR: [{ ToDate: null }, { ToDate: { gt: new Date() } }] },
        orderBy: { CreatedAt: "desc" },
        take: 1,
        select: { Mentor: { select: { User: { select: { Name: true } } } } },
      },
    },
  });

  const signedUrlMap = await createSignedProfileImageUrls(
    students.map((s) => s.User.ProfileImagePath)
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Search and Actions Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <Search placeholder="Search by name, email, or ID..." />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={studentLimitReached ? "destructive" : "secondary"}
              className="text-xs px-2.5 py-1 font-semibold"
            >
              {studentCountTotal.toLocaleString("en-IN")} / {formatLimitLabel(studentLimit)} students
            </Badge>
            <Link href="/admin/students/promote">
              <Button variant="outline" className="gap-2">
                <GraduationCap className="size-4" />
                Batch Promotion
              </Button>
            </Link>
            {entitlements.features.featCsvImport && (
              <Link href="/admin/students/import">
                <Button variant="outline" className="gap-2">
                  <Upload className="size-4" />
                  Import CSV
                </Button>
              </Link>
            )}
            <GuardedAddButton
              href="/admin/students/add"
              label="Add Student"
              blocked={studentLimitReached}
              modalTitle="Student Limit Reached"
              modalMessage={studentLimitMsg}
              current={studentCountTotal}
              limit={studentLimit}
              planName={entitlements.planName}
            />
          </div>
        </CardContent>
      </Card>

      {/* Student Table */}
      <Card>
        {students.length === 0 ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title={query ? "No matching students found" : "No students registered yet"}
            description={
              query
                ? `No students matched "${query}". Try searching with a different name, email, or enrollment number.`
                : "Add your first student to start managing mentoring assignments and sessions."
            }
            action={
              !query ? (
                <GuardedAddButton
                  href="/admin/students/add"
                  label="Add Student"
                  blocked={studentLimitReached}
                  modalTitle="Student Limit Reached"
                  modalMessage={studentLimitMsg}
                  current={studentCountTotal}
                  limit={studentLimit}
                  planName={entitlements.planName}
                />
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Student Details</TableHead>
                <TableHead>Institute</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Mentor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Account Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => {
                const accountStatus =
                  AccountStatusCodeById[student.User.AccountStatusID] ?? "INVITED";
                const isActive = student.ActivityStatusID === ActivityStatusIds.ACTIVE;
                return (
                <TableRow key={student.StudentSID} className="group">
                  <TableCell>
                    <div className="flex items-center gap-4">
                      <ProfileAvatar
                        name={student.User.Name}
                        src={
                          student.User.ProfileImagePath
                            ? signedUrlMap[student.User.ProfileImagePath]
                            : null
                        }
                      />
                      <div>
                        <div className="text-sm font-bold text-foreground">{student.User.Name}</div>
                        <div className="text-xs text-muted-foreground">{student.User.Email}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {student.Department?.Institute ? (
                      <div className="flex flex-col items-start gap-0.5" title={student.Department.Institute.InstituteName}>
                        <Badge variant="secondary" className="font-bold">
                          {student.Department.Institute.InstituteCode}
                        </Badge>
                        {student.Department.Institute.DegreeName && (
                          <span className="text-xs text-muted-foreground">
                            {student.Department.Institute.DegreeName}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-foreground font-medium">{student.Department?.DepartmentName || "Unassigned"}</div>
                    {student.CurrentSem ? (
                      <div className="text-xs text-muted-foreground">Sem {student.CurrentSem}</div>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm text-foreground">
                      <User className="size-4 text-muted-foreground" />
                      {student.StudentMentors[0]?.Mentor?.User?.Name || "Not assigned"}
                    </div>
                  </TableCell>
                  <TableCell>
                    {isActive ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="warning">Inactive</Badge>
                    )}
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
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Link href={`/admin/students/${student.StudentSID}`}>
                        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground">
                          <Eye className="size-4" />
                        </Button>
                      </Link>
                      <Link href={`/admin/students/${student.StudentSID}/edit`}>
                        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground">
                          <Pencil className="size-4" />
                        </Button>
                      </Link>
                      <form action={deleteStudent}>
                        <input type="hidden" name="studentSid" value={student.StudentSID} />
                        <DeleteButton />
                      </form>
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
          totalItems={totalStudents}
          pageSize={pageSize}
          itemLabel="students"
        />
      </Card>
    </div>
  );
}

import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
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

const ALLOWED_PAGE_SIZES = [5, 10, 15, 20, 30] as const;

async function deleteStudent(formData: FormData) {
  "use server";
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") return;

  const id = Number(formData.get("studentId"));
  if (!Number.isInteger(id) || id <= 0) return;

  const student = await prisma.student.findFirst({
    where: { StudentID: id, CollegeID: user.CollegeID },
    select: { UserID: true },
  });
  if (student) {
    await prisma.users.deleteMany({
      where: {
        UserID: student.UserID,
        CollegeID: user.CollegeID,
        Role: "STUDENT",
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

  const whereClause = {
    CollegeID,
    OR: [
      { StudentName: { contains: query, mode: "insensitive" as const } },
      { EmailAddress: { contains: query, mode: "insensitive" as const } },
      { department: { DepartmentName: { contains: query, mode: "insensitive" as const } } },
      { EnrollmentNo: { contains: query, mode: "insensitive" as const } },
      ...(isNaN(Number(query)) || query === "" ? [] : [{ StudentID: Number(query) }]),
    ],
  };

  const totalStudents = await prisma.student.count({ where: whereClause });
  const totalPages = Math.max(1, Math.ceil(totalStudents / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const students = await prisma.student.findMany({
    where: whereClause,
    orderBy: { StudentID: "desc" },
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      StudentID: true, EmailAddress: true, StudentName: true,
      Status: true, CurrentSem: true,
      users: { select: { AccountStatus: true, ProfileImagePath: true } },
      department: { select: { DepartmentName: true } },
      studentmentor: {
        where: { OR: [{ ToDate: null }, { ToDate: { gt: new Date() } }] },
        orderBy: { CreatedAt: "desc" },
        take: 1,
        select: { mentor: { select: { MentorName: true } } },
      },
    },
  });

  const signedUrlMap = await createSignedProfileImageUrls(
    students.map((s) => s.users.ProfileImagePath)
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
            <Link href="/admin/students/promote">
              <Button variant="outline" className="gap-2">
                <GraduationCap className="size-4" />
                Batch Promotion
              </Button>
            </Link>
            <Link href="/admin/students/import">
              <Button variant="outline" className="gap-2">
                <Upload className="size-4" />
                Import CSV
              </Button>
            </Link>
            <Link href="/admin/students/add">
              <Button className="gap-2">
                <UserPlus className="size-4" />
                Add Student
              </Button>
            </Link>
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
                <Link href="/admin/students/add">
                  <Button className="gap-2">
                    <UserPlus className="size-4" />
                    Add Student
                  </Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Student Details</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Mentor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Account Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.StudentID} className="group">
                  <TableCell>
                    <div className="flex items-center gap-4">
                      <ProfileAvatar
                        name={student.StudentName}
                        src={
                          student.users.ProfileImagePath
                            ? signedUrlMap[student.users.ProfileImagePath]
                            : null
                        }
                      />
                      <div>
                        <div className="text-sm font-bold text-foreground">{student.StudentName}</div>
                        <div className="text-xs text-muted-foreground">{student.EmailAddress}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-foreground font-medium">{student.department?.DepartmentName || "Unassigned"}</div>
                    {student.CurrentSem ? (
                      <div className="text-xs text-muted-foreground">Sem {student.CurrentSem}</div>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm text-foreground">
                      <User className="size-4 text-muted-foreground" />
                      {student.studentmentor[0]?.mentor?.MentorName || "Not assigned"}
                    </div>
                  </TableCell>
                  <TableCell>
                    {student.Status ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="warning">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        student.users.AccountStatus === "ACTIVE"
                          ? "success"
                          : student.users.AccountStatus === "SUSPENDED"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {student.users.AccountStatus}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Link href={`/admin/students/${student.StudentID}`}>
                        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground">
                          <Eye className="size-4" />
                        </Button>
                      </Link>
                      <Link href={`/admin/students/${student.StudentID}/edit`}>
                        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground">
                          <Pencil className="size-4" />
                        </Button>
                      </Link>
                      <form action={deleteStudent}>
                        <input type="hidden" name="studentId" value={student.StudentID} />
                        <DeleteButton />
                      </form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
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

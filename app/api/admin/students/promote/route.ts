import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { DESCRIPTION_MAX_LENGTH } from "@/app/lib/validation";

const PromoteBatchSchema = z.object({
  studentIds: z
    .array(z.number().int().positive())
    .min(1, "Select at least one student"),
  action: z.enum(["PROMOTE", "DEMOTE", "SET_SEM", "GRADUATE", "REACTIVATE"]),
  targetSem: z.number().int().min(1).max(12).optional(),
  maxSem: z.number().int().min(1).max(12).default(8),
  graduateAtMax: z.boolean().default(true),
  mentorAction: z.enum(["KEEP", "END_ONLY", "REASSIGN"]).default("KEEP"),
  newMentorId: z.number().int().positive().nullable().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().nullable().optional(),
  description: z
    .string()
    .max(
      DESCRIPTION_MAX_LENGTH,
      `Description must not exceed ${DESCRIPTION_MAX_LENGTH} characters`,
    )
    .optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }
  if (user.Role !== "ADMIN") {
    return NextResponse.json(
      { success: false, message: "Forbidden: Admin access required" },
      { status: 403 },
    );
  }

  const now = new Date();
  const CollegeID = user.CollegeID;

  const [students, mentors] = await Promise.all([
    prisma.student.findMany({
      where: { CollegeID },
      orderBy: [{ CurrentSem: "asc" }, { StudentName: "asc" }],
      select: {
        StudentID: true,
        StudentName: true,
        EnrollmentNo: true,
        EmailAddress: true,
        department: { select: { DepartmentName: true } },
        CurrentSem: true,
        Status: true,
        studentmentor: {
          where: {
            OR: [{ ToDate: null }, { ToDate: { gt: now } }],
          },
          orderBy: { FromDate: "desc" },
          take: 1,
          select: {
            StudentMentorID: true,
            MentorID: true,
            FromDate: true,
            ToDate: true,
            mentor: {
              select: {
                MentorID: true,
                MentorName: true,
                department: { select: { DepartmentName: true } },
              },
            },
          },
        },
      },
    }),
    prisma.mentor.findMany({
      where: { CollegeID },
      orderBy: { MentorName: "asc" },
      select: {
        MentorID: true,
        MentorName: true,
        department: { select: { DepartmentName: true } },
        _count: {
          select: {
            studentmentor: {
              where: {
                OR: [{ ToDate: null }, { ToDate: { gt: now } }],
              },
            },
          },
        },
      },
    }),
  ]);

  const formattedStudents = students.map((s) => {
    const active = s.studentmentor[0] ?? null;
    return {
      StudentID: s.StudentID,
      StudentName: s.StudentName,
      EnrollmentNo: s.EnrollmentNo,
      EmailAddress: s.EmailAddress,
      Department: s.department?.DepartmentName || "Unassigned",
      CurrentSem: s.CurrentSem,
      Status: s.Status ?? true,
      activeMentor: active
        ? {
            StudentMentorID: active.StudentMentorID,
            MentorID: active.MentorID,
            MentorName: active.mentor.MentorName,
            Department: active.mentor.department?.DepartmentName || null,
            FromDate: active.FromDate,
          }
        : null,
    };
  });

  const formattedMentors = mentors.map((m) => ({
    MentorID: m.MentorID,
    MentorName: m.MentorName,
    Department: m.department?.DepartmentName || "General",
    activeMentees: m._count.studentmentor,
  }));

  const departments = Array.from(
    new Set(formattedStudents.map((s) => s.Department).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  const semesters = Array.from(
    new Set(
      formattedStudents
        .map((s) => s.CurrentSem)
        .filter((sem): sem is number => sem !== null && sem !== undefined),
    ),
  ).sort((a, b) => a - b);

  return NextResponse.json({
    success: true,
    students: formattedStudents,
    mentors: formattedMentors,
    departments,
    semesters,
  });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }
    if (user.Role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Admin access required" },
        { status: 403 },
      );
    }

    const rawBody = await req.json();
    const parsed = PromoteBatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid request payload",
        },
        { status: 400 },
      );
    }

    const {
      studentIds,
      action,
      targetSem,
      maxSem,
      graduateAtMax,
      mentorAction,
      newMentorId,
      fromDate,
      toDate,
      description,
    } = parsed.data;

    if (action === "SET_SEM" && !targetSem) {
      return NextResponse.json(
        { success: false, message: "Target semester is required for SET_SEM" },
        { status: 400 },
      );
    }

    if (mentorAction === "REASSIGN" && !newMentorId) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select a mentor for batch re-assignment",
        },
        { status: 400 },
      );
    }

    const now = new Date();
    const effectiveFromDate = fromDate ? new Date(fromDate) : now;
    const effectiveToDate = toDate ? new Date(toDate) : null;

    if (
      Number.isNaN(effectiveFromDate.getTime()) ||
      (effectiveToDate && Number.isNaN(effectiveToDate.getTime()))
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid date format provided" },
        { status: 400 },
      );
    }

    if (effectiveToDate && effectiveToDate <= effectiveFromDate) {
      return NextResponse.json(
        { success: false, message: "End date must be after start date" },
        { status: 400 },
      );
    }

    const CollegeID = user.CollegeID;
    const uniqueStudentIds = Array.from(new Set(studentIds));

    if (mentorAction === "REASSIGN" && newMentorId) {
      const mentorExists = await prisma.mentor.findFirst({
        where: { MentorID: newMentorId, CollegeID },
        select: { MentorID: true },
      });
      if (!mentorExists) {
        return NextResponse.json(
          { success: false, message: "Selected mentor not found in your college" },
          { status: 404 },
        );
      }
    }

    const archiveDate = effectiveFromDate <= now ? effectiveFromDate : now;

    const result = await prisma.$transaction(async (tx) => {
      const students = await tx.student.findMany({
        where: {
          CollegeID,
          StudentID: { in: uniqueStudentIds },
        },
        select: {
          StudentID: true,
          CurrentSem: true,
          Status: true,
        },
      });

      if (students.length === 0) {
        return null;
      }

      const validIds = students.map((s) => s.StudentID);
      let promotedCount = 0;
      let demotedCount = 0;
      let setSemCount = 0;
      let graduatedCount = 0;
      let reactivatedCount = 0;
      const graduatedStudentIds: number[] = [];
      const activeTargetIds: number[] = [];

      for (const s of students) {
        const curSem = s.CurrentSem ?? 0;

        if (action === "PROMOTE") {
          if (graduateAtMax && curSem >= maxSem) {
            await tx.student.update({
              where: { StudentID: s.StudentID },
              data: { Status: false, UpdatedAt: now },
            });
            graduatedCount += 1;
            graduatedStudentIds.push(s.StudentID);
          } else {
            const nextSem = Math.min(curSem + 1, 12);
            await tx.student.update({
              where: { StudentID: s.StudentID },
              data: { CurrentSem: nextSem, Status: true, UpdatedAt: now },
            });
            promotedCount += 1;
            activeTargetIds.push(s.StudentID);
          }
        } else if (action === "DEMOTE") {
          const prevSem = curSem > 1 ? curSem - 1 : 1;
          await tx.student.update({
            where: { StudentID: s.StudentID },
            data: { CurrentSem: prevSem, UpdatedAt: now },
          });
          demotedCount += 1;
          activeTargetIds.push(s.StudentID);
        } else if (action === "SET_SEM" && targetSem) {
          await tx.student.update({
            where: { StudentID: s.StudentID },
            data: { CurrentSem: targetSem, Status: true, UpdatedAt: now },
          });
          setSemCount += 1;
          activeTargetIds.push(s.StudentID);
        } else if (action === "GRADUATE") {
          await tx.student.update({
            where: { StudentID: s.StudentID },
            data: { Status: false, UpdatedAt: now },
          });
          graduatedCount += 1;
          graduatedStudentIds.push(s.StudentID);
        } else if (action === "REACTIVATE") {
          await tx.student.update({
            where: { StudentID: s.StudentID },
            data: { Status: true, UpdatedAt: now },
          });
          reactivatedCount += 1;
          activeTargetIds.push(s.StudentID);
        }
      }

      let archivedMentorships = 0;
      let createdMentorships = 0;

      // Always end active mentorships for students who just graduated
      const idsToEnd =
        mentorAction === "END_ONLY" || mentorAction === "REASSIGN"
          ? validIds
          : graduatedStudentIds;

      if (idsToEnd.length > 0) {
        const archived = await tx.studentmentor.updateMany({
          where: {
            CollegeID,
            StudentID: { in: idsToEnd },
            OR: [{ ToDate: null }, { ToDate: { gt: now } }],
          },
          data: {
            ToDate: archiveDate,
            UpdatedAt: now,
          },
        });
        archivedMentorships = archived.count;
      }

      // Only assign new mentor to non-graduated students in the batch
      if (
        mentorAction === "REASSIGN" &&
        newMentorId &&
        activeTargetIds.length > 0
      ) {
        const assignmentNote =
          description?.trim() || "Batch Semester Promotion Assignment";
        const created = await tx.studentmentor.createMany({
          data: activeTargetIds.map((studentId) => ({
            CollegeID,
            MentorID: newMentorId,
            StudentID: studentId,
            FromDate: effectiveFromDate,
            ToDate: effectiveToDate,
            Description: assignmentNote,
            CreatedAt: now,
            UpdatedAt: now,
          })),
        });
        createdMentorships = created.count;
      }

      return {
        totalProcessed: students.length,
        promotedCount,
        demotedCount,
        setSemCount,
        graduatedCount,
        reactivatedCount,
        archivedMentorships,
        createdMentorships,
      };
    });

    if (!result) {
      return NextResponse.json(
        { success: false, message: "No matching students found in your college" },
        { status: 404 },
      );
    }

    revalidatePath("/admin/students");
    revalidatePath("/admin/students/promote");
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/mentors/assignmentor");
    revalidatePath("/mentor/students");
    revalidatePath("/student/dashboard");

    return NextResponse.json({
      success: true,
      message: "Batch promotion completed successfully",
      summary: result,
    });
  } catch (error) {
    console.error("Batch promotion error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to process batch promotion" },
      { status: 500 },
    );
  }
}

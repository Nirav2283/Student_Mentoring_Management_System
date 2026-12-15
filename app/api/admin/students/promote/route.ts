import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { DESCRIPTION_MAX_LENGTH } from "@/app/lib/validation";
import {
  ActivityStatusIds,
  SchemaCodes,
  generateUniqueSID,
  isValidSID,
} from "@/app/lib/schemaCodes";

const PromoteBatchSchema = z.object({
  studentSids: z
    .array(
      z
        .string()
        .trim()
        .refine((v) => isValidSID(v, SchemaCodes.Student), "Invalid student ID"),
    )
    .min(1, "Select at least one student"),
  action: z.enum(["PROMOTE", "DEMOTE", "SET_SEM", "GRADUATE", "REACTIVATE"]),
  targetSem: z.number().int().min(1).max(12).optional(),
  maxSem: z.number().int().min(1).max(12).default(8),
  graduateAtMax: z.boolean().default(true),
  mentorAction: z.enum(["KEEP", "END_ONLY", "REASSIGN"]).default("KEEP"),
  newMentorSid: z
    .string()
    .trim()
    .refine((v) => isValidSID(v, SchemaCodes.Mentor), "Invalid mentor ID")
    .nullable()
    .optional(),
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
    prisma.students.findMany({
      where: { CollegeID },
      orderBy: [{ CurrentSem: "asc" }, { User: { Name: "asc" } }],
      select: {
        StudentSID: true,
        EnrollmentNo: true,
        User: { select: { Name: true, Email: true } },
        Department: { select: { DepartmentName: true } },
        CurrentSem: true,
        ActivityStatusID: true,
        StudentMentors: {
          where: {
            OR: [{ ToDate: null }, { ToDate: { gt: now } }],
          },
          orderBy: { FromDate: "desc" },
          take: 1,
          select: {
            StudentMentorSID: true,
            FromDate: true,
            ToDate: true,
            Mentor: {
              select: {
                MentorSID: true,
                User: { select: { Name: true } },
                Department: { select: { DepartmentName: true } },
              },
            },
          },
        },
      },
    }),
    prisma.mentors.findMany({
      where: { CollegeID },
      orderBy: { User: { Name: "asc" } },
      select: {
        MentorSID: true,
        User: { select: { Name: true } },
        Department: { select: { DepartmentName: true } },
        _count: {
          select: {
            StudentMentors: {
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
    const active = s.StudentMentors[0] ?? null;
    return {
      StudentSID: s.StudentSID,
      StudentName: s.User.Name,
      EnrollmentNo: s.EnrollmentNo,
      EmailAddress: s.User.Email,
      Department: s.Department?.DepartmentName || "Unassigned",
      CurrentSem: s.CurrentSem,
      Status: s.ActivityStatusID === ActivityStatusIds.ACTIVE,
      activeMentor: active
        ? {
            StudentMentorSID: active.StudentMentorSID,
            MentorSID: active.Mentor.MentorSID,
            MentorName: active.Mentor.User.Name,
            Department: active.Mentor.Department?.DepartmentName || null,
            FromDate: active.FromDate,
          }
        : null,
    };
  });

  const formattedMentors = mentors.map((m) => ({
    MentorSID: m.MentorSID,
    MentorName: m.User.Name,
    Department: m.Department?.DepartmentName || "General",
    activeMentees: m._count.StudentMentors,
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
      studentSids,
      action,
      targetSem,
      maxSem,
      graduateAtMax,
      mentorAction,
      newMentorSid,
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

    if (mentorAction === "REASSIGN" && !newMentorSid) {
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
    const uniqueStudentSids = Array.from(new Set(studentSids));

    let resolvedNewMentorId: number | null = null;
    if (mentorAction === "REASSIGN" && newMentorSid) {
      const mentorExists = await prisma.mentors.findFirst({
        where: { MentorSID: newMentorSid, CollegeID },
        select: { MentorID: true },
      });
      if (!mentorExists) {
        return NextResponse.json(
          { success: false, message: "Selected mentor not found in your college" },
          { status: 404 },
        );
      }
      resolvedNewMentorId = mentorExists.MentorID;
    }

    const archiveDate = effectiveFromDate <= now ? effectiveFromDate : now;

    const result = await prisma.$transaction(async (tx) => {
      const students = await tx.students.findMany({
        where: {
          CollegeID,
          StudentSID: { in: uniqueStudentSids },
        },
        select: {
          StudentID: true,
          CurrentSem: true,
          ActivityStatusID: true,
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
            await tx.students.update({
              where: { StudentID: s.StudentID },
              data: { ActivityStatusID: ActivityStatusIds.INACTIVE },
            });
            graduatedCount += 1;
            graduatedStudentIds.push(s.StudentID);
          } else {
            const nextSem = Math.min(curSem + 1, 12);
            await tx.students.update({
              where: { StudentID: s.StudentID },
              data: { CurrentSem: nextSem, ActivityStatusID: ActivityStatusIds.ACTIVE },
            });
            promotedCount += 1;
            activeTargetIds.push(s.StudentID);
          }
        } else if (action === "DEMOTE") {
          const prevSem = curSem > 1 ? curSem - 1 : 1;
          await tx.students.update({
            where: { StudentID: s.StudentID },
            data: { CurrentSem: prevSem },
          });
          demotedCount += 1;
          activeTargetIds.push(s.StudentID);
        } else if (action === "SET_SEM" && targetSem) {
          await tx.students.update({
            where: { StudentID: s.StudentID },
            data: { CurrentSem: targetSem, ActivityStatusID: ActivityStatusIds.ACTIVE },
          });
          setSemCount += 1;
          activeTargetIds.push(s.StudentID);
        } else if (action === "GRADUATE") {
          await tx.students.update({
            where: { StudentID: s.StudentID },
            data: { ActivityStatusID: ActivityStatusIds.INACTIVE },
          });
          graduatedCount += 1;
          graduatedStudentIds.push(s.StudentID);
        } else if (action === "REACTIVATE") {
          await tx.students.update({
            where: { StudentID: s.StudentID },
            data: { ActivityStatusID: ActivityStatusIds.ACTIVE },
          });
          reactivatedCount += 1;
          activeTargetIds.push(s.StudentID);
        }
      }

      let archivedMentorships = 0;
      let createdMentorships = 0;

      const idsToEnd =
        mentorAction === "END_ONLY" || mentorAction === "REASSIGN"
          ? validIds
          : graduatedStudentIds;

      if (idsToEnd.length > 0) {
        const archived = await tx.studentMentors.updateMany({
          where: {
            CollegeID,
            StudentID: { in: idsToEnd },
            OR: [{ ToDate: null }, { ToDate: { gt: now } }],
          },
          data: {
            ToDate: archiveDate,
          },
        });
        archivedMentorships = archived.count;
      }

      if (
        mentorAction === "REASSIGN" &&
        resolvedNewMentorId &&
        activeTargetIds.length > 0
      ) {
        const assignmentNote =
          description?.trim() || "Batch Semester Promotion Assignment";
        const created = await tx.studentMentors.createMany({
          data: activeTargetIds.map((studentId) => ({
            StudentMentorSID: generateUniqueSID(SchemaCodes.StudentMentor),
            CollegeID,
            MentorID: resolvedNewMentorId,
            StudentID: studentId,
            FromDate: effectiveFromDate,
            ToDate: effectiveToDate,
            Description: assignmentNote,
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

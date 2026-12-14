import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { NextResponse } from "next/server";
import {
  BulkMentorshipAssignmentSchema,
  MentorshipAssignmentSchema,
  UpdateMentorshipDatesSchema,
  formatZodErrorMessage,
} from "@/app/lib/validation";

export async function GET() {
  const now = new Date();
  const user = await getSessionUser();

  if (!user) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 }
    );
  }
  if (user.Role !== "ADMIN") {
    return NextResponse.json(
      { success: false, message: "Forbidden: Admin access required" },
      { status: 403 }
    );
  }

  const CollegeID = user.CollegeID;

  const [activemappings, unassignedStudents, mentors] = await Promise.all([
    prisma.studentmentor.findMany({
      where: {
        CollegeID,
        OR: [{ ToDate: null }, { ToDate: { gt: now } }],
        student: { NOT: { Status: false } },
      },
      include: {
        student: {
          include: {
            department: { select: { DepartmentName: true } },
            users: { select: { ProfileImagePath: true } },
          },
        },
        mentor: { include: { department: { select: { DepartmentName: true } } } },
        college: true,
      },
    }),
    prisma.student.findMany({
      where: {
        CollegeID,
        AND: [
          { NOT: { Status: false } },
          {
            NOT: {
              studentmentor: {
                some: {
                  OR: [{ ToDate: null }, { ToDate: { gt: now } }],
                },
              },
            },
          },
        ],
      },
      include: {
        college: true,
        department: { select: { DepartmentName: true } },
      },
    }),
    prisma.mentor.findMany({
      where: { CollegeID },
      select: {
        MentorID: true,
        MentorName: true,
        department: { select: { DepartmentName: true } },
      },
    }),
  ]);

  const signedUrlMap = await createSignedProfileImageUrls(
    activemappings.map((m) => m.student.users?.ProfileImagePath)
  );

  const enrichedActiveMappings = activemappings.map((m) => ({
    ...m,
    studentPhotoUrl: m.student.users?.ProfileImagePath
      ? signedUrlMap[m.student.users.ProfileImagePath] ?? null
      : null,
  }));

  return NextResponse.json({
    unassignedStudents,
    activemappings: enrichedActiveMappings,
    mentors,
  });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }
    if (user.Role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();

    // Bulk assignment branch
    if (Array.isArray(body?.studentIds)) {
      const bulkParsed = BulkMentorshipAssignmentSchema.safeParse(body);
      if (!bulkParsed.success) {
        return NextResponse.json(
          { success: false, message: formatZodErrorMessage(bulkParsed.error) },
          { status: 400 }
        );
      }

      const uniqueStudentIds = Array.from(new Set(bulkParsed.data.studentIds));
      const { mentorId, fromDate, toDate, description } = bulkParsed.data;
      const parsedFromDate = new Date(fromDate);
      const parsedToDate = toDate ? new Date(toDate) : null;
      const now = new Date();

      const bulkResult = await prisma.$transaction(async (tx) => {
        const mentor = await tx.mentor.findFirst({
          where: { MentorID: mentorId, CollegeID: user.CollegeID },
          select: { MentorID: true },
        });
        if (!mentor) {
          return { error: "Selected mentor not found in your college", status: 404 as const };
        }

        const activeStudents = await tx.student.findMany({
          where: {
            StudentID: { in: uniqueStudentIds },
            CollegeID: user.CollegeID,
            NOT: { Status: false },
          },
          select: { StudentID: true },
        });
        const validIds = activeStudents.map((s) => s.StudentID);
        if (validIds.length === 0) {
          return { error: "No eligible active students found to assign", status: 400 as const };
        }

        const alreadyAssigned = await tx.studentmentor.findMany({
          where: {
            StudentID: { in: validIds },
            CollegeID: user.CollegeID,
            OR: [{ ToDate: null }, { ToDate: { gt: now } }],
          },
          select: { StudentID: true },
        });
        const assignedSet = new Set(alreadyAssigned.map((a) => a.StudentID));
        const toCreateIds = validIds.filter((id) => !assignedSet.has(id));

        if (toCreateIds.length === 0) {
          return {
            error: "All selected students already have an active mentor assignment",
            status: 409 as const,
          };
        }

        await tx.studentmentor.createMany({
          data: toCreateIds.map((sid) => ({
            CollegeID: user.CollegeID,
            MentorID: mentor.MentorID,
            StudentID: sid,
            Description: description || null,
            FromDate: parsedFromDate,
            ToDate: parsedToDate,
          })),
        });

        return {
          assignedCount: toCreateIds.length,
          skippedCount: uniqueStudentIds.length - toCreateIds.length,
        };
      });

      if ("error" in bulkResult) {
        return NextResponse.json(
          { success: false, message: bulkResult.error },
          { status: bulkResult.status }
        );
      }

      return NextResponse.json({
        success: true,
        assignedCount: bulkResult.assignedCount,
        skippedCount: bulkResult.skippedCount,
        message: `Assigned ${bulkResult.assignedCount} student${bulkResult.assignedCount === 1 ? "" : "s"} successfully.`,
      });
    }

    const parsed = MentorshipAssignmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { mentorId, studentId, fromDate, toDate, description } = parsed.data;
    const parsedFromDate = new Date(fromDate);
    const parsedToDate = toDate ? new Date(toDate) : null;

    const now = new Date();
    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "StudentID" FROM "student" WHERE "StudentID" = ${studentId} AND "CollegeID" = ${user.CollegeID} FOR UPDATE`;

      const [student, mentor] = await Promise.all([
        tx.student.findFirst({
          where: { StudentID: studentId, CollegeID: user.CollegeID },
          select: { StudentID: true, Status: true },
        }),
        tx.mentor.findFirst({
          where: { MentorID: mentorId, CollegeID: user.CollegeID },
          select: { MentorID: true },
        }),
      ]);

      if (!student || !mentor) {
        return { error: "Student or Mentor not found in your college", status: 404 as const };
      }

      if (student.Status === false) {
        return { error: "Cannot assign a mentor to an inactive student", status: 400 as const };
      }

      const existingActive = await tx.studentmentor.findFirst({
        where: {
          StudentID: student.StudentID,
          CollegeID: user.CollegeID,
          OR: [{ ToDate: null }, { ToDate: { gt: now } }],
        },
        select: { StudentMentorID: true },
      });

      if (existingActive) {
        return { error: "Student already has an active mentor assignment", status: 409 as const };
      }

      const created = await tx.studentmentor.create({
        data: {
          CollegeID: user.CollegeID,
          MentorID: mentor.MentorID,
          StudentID: student.StudentID,
          Description: description || null,
          FromDate: parsedFromDate,
          ToDate: parsedToDate,
        },
      });

      return { newAssignment: created };
    });

    if ("error" in txResult) {
      return NextResponse.json(
        { success: false, message: txResult.error },
        { status: txResult.status }
      );
    }

    return NextResponse.json({ success: true, newAssignment: txResult.newAssignment });
  } catch (err) {
    console.error("Assignment error:", err);
    return NextResponse.json(
      { success: false, message: "Assignment failed. Ensure Student/Mentor IDs are valid." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }
    if (user.Role !== "ADMIN") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = UpdateMentorshipDatesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { studentMentorId, fromDate, toDate, description } = parsed.data;

    const existing = await prisma.studentmentor.findFirst({
      where: {
        StudentMentorID: studentMentorId,
        CollegeID: user.CollegeID,
      },
      select: { StudentMentorID: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Mentorship assignment not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.studentmentor.update({
      where: { StudentMentorID: studentMentorId },
      data: {
        FromDate: new Date(fromDate),
        ToDate: toDate ? new Date(toDate) : null,
        ...(description !== undefined ? { Description: description || null } : {}),
        UpdatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Mentorship dates updated successfully.",
      updated,
    });
  } catch (error) {
    console.error("PATCH mentorship error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update mentorship dates" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (user.Role !== "ADMIN") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();

    if (Array.isArray(body?.studentMentorIds)) {
      const uniqueIds = Array.from(
        new Set(
          body.studentMentorIds
            .map((id: unknown) => Number(id))
            .filter((id: number) => Number.isInteger(id) && id > 0)
        )
      ) as number[];

      if (uniqueIds.length === 0) {
        return NextResponse.json(
          { success: false, message: "Please select at least one mentorship to end." },
          { status: 400 }
        );
      }
      if (uniqueIds.length > 200) {
        return NextResponse.json(
          { success: false, message: "You can end up to 200 mentorships at a time." },
          { status: 400 }
        );
      }

      const result = await prisma.studentmentor.updateMany({
        where: {
          StudentMentorID: { in: uniqueIds },
          CollegeID: user.CollegeID,
        },
        data: { ToDate: new Date() },
      });

      return NextResponse.json({
        success: true,
        endedCount: result.count,
        message: `Ended ${result.count} mentorship${result.count === 1 ? "" : "s"} successfully.`,
      });
    }

    const studentMentorId = Number(body?.studentMentorId);

    if (!Number.isInteger(studentMentorId) || studentMentorId <= 0) {
      return NextResponse.json(
        { message: "Valid StudentMentorID is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.studentmentor.findFirst({
      where: {
        StudentMentorID: studentMentorId,
        CollegeID: user.CollegeID,
      },
      select: { StudentMentorID: true },
    });

    if (!existing) {
      return NextResponse.json(
        { message: "Mentorship assignment not found" },
        { status: 404 }
      );
    }

    await prisma.studentmentor.update({
      where: { StudentMentorID: studentMentorId },
      data: { ToDate: new Date() },
    });

    return NextResponse.json({ message: "Mentorship ended successfully" });
  } catch (error) {
    console.error("DELETE mentorship error:", error);
    return NextResponse.json(
      { message: "Failed to end mentorship" },
      { status: 500 }
    );
  }
}

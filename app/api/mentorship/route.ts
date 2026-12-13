import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { NextResponse } from "next/server";
import { MentorshipAssignmentSchema, formatZodErrorMessage } from "@/app/lib/validation";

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

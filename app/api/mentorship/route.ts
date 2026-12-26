import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { NextResponse } from "next/server";
import {
  BulkMentorshipAssignmentSchema,
  MentorshipAssignmentSchema,
  UpdateMentorshipDatesSchema,
  formatZodErrorMessage,
} from "@/app/lib/validation";
import {
  ActivityStatusIds,
  SchemaCodes,
  generateUniqueSID,
  isValidSID,
} from "@/app/lib/schemaCodes";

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

  const [activemappingsRaw, unassignedStudentsRaw, mentorsRaw] = await Promise.all([
    prisma.studentMentors.findMany({
      where: {
        CollegeID,
        OR: [{ ToDate: null }, { ToDate: { gt: now } }],
        Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
      },
      select: {
        StudentMentorSID: true,
        FromDate: true,
        ToDate: true,
        Description: true,
        Student: {
          select: {
            StudentSID: true,
            EnrollmentNo: true,
            Department: { select: { DepartmentName: true } },
            User: { select: { Name: true, ProfileImagePath: true } },
          },
        },
        Mentor: {
          select: {
            MentorSID: true,
            Department: { select: { DepartmentName: true } },
            User: { select: { Name: true } },
          },
        },
      },
    }),
    prisma.students.findMany({
      where: {
        CollegeID,
        AND: [
          { ActivityStatusID: ActivityStatusIds.ACTIVE },
          {
            NOT: {
              StudentMentors: {
                some: {
                  OR: [{ ToDate: null }, { ToDate: { gt: now } }],
                },
              },
            },
          },
        ],
      },
      select: {
        StudentSID: true,
        EnrollmentNo: true,
        Department: { select: { DepartmentName: true } },
        User: { select: { Name: true } },
      },
    }),
    prisma.mentors.findMany({
      where: { CollegeID },
      select: {
        MentorSID: true,
        User: { select: { Name: true } },
        Department: { select: { DepartmentName: true } },
      },
    }),
  ]);

  const signedUrlMap = await createSignedProfileImageUrls(
    activemappingsRaw.map((m) => m.Student.User?.ProfileImagePath)
  );

  const activemappings = activemappingsRaw.map((m) => ({
    StudentMentorSID: m.StudentMentorSID,
    FromDate: m.FromDate,
    ToDate: m.ToDate,
    Description: m.Description,
    studentPhotoUrl: m.Student.User?.ProfileImagePath
      ? signedUrlMap[m.Student.User.ProfileImagePath] ?? null
      : null,
    student: {
      StudentSID: m.Student.StudentSID,
      EnrollmentNo: m.Student.EnrollmentNo,
      StudentName: m.Student.User.Name,
      department: m.Student.Department,
    },
    mentor: {
      MentorSID: m.Mentor.MentorSID,
      MentorName: m.Mentor.User.Name,
      department: m.Mentor.Department,
    },
  }));

  const unassignedStudents = unassignedStudentsRaw.map((s) => ({
    StudentSID: s.StudentSID,
    EnrollmentNo: s.EnrollmentNo,
    StudentName: s.User.Name,
    department: s.Department,
  }));

  const mentors = mentorsRaw.map((m) => ({
    MentorSID: m.MentorSID,
    MentorName: m.User.Name,
    department: m.Department,
  }));

  return NextResponse.json({
    unassignedStudents,
    activemappings,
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

    const mappingCheck = await checkFeatureAccess(
      user.CollegeID,
      "featMentorMapping",
      "Mentor Assignment & Mapping"
    );
    if (!mappingCheck.allowed) {
      return NextResponse.json(
        { success: false, message: mappingCheck.message },
        { status: 403 }
      );
    }

    const body = await req.json();

    // Bulk assignment branch
    if (Array.isArray(body?.studentSids)) {
      const bulkParsed = BulkMentorshipAssignmentSchema.safeParse(body);
      if (!bulkParsed.success) {
        return NextResponse.json(
          { success: false, message: formatZodErrorMessage(bulkParsed.error) },
          { status: 400 }
        );
      }

      const uniqueStudentSids = Array.from(new Set(bulkParsed.data.studentSids));
      const { mentorSid, fromDate, toDate, description } = bulkParsed.data;
      const parsedFromDate = new Date(fromDate);
      const parsedToDate = toDate ? new Date(toDate) : null;
      const now = new Date();

      const bulkResult = await prisma.$transaction(async (tx) => {
        const mentor = await tx.mentors.findFirst({
          where: { MentorSID: mentorSid, CollegeID: user.CollegeID },
          select: { MentorID: true },
        });
        if (!mentor) {
          return { error: "Selected mentor not found in your college", status: 404 as const };
        }

        const activeStudents = await tx.students.findMany({
          where: {
            StudentSID: { in: uniqueStudentSids },
            CollegeID: user.CollegeID,
            ActivityStatusID: ActivityStatusIds.ACTIVE,
          },
          select: { StudentID: true },
        });
        const validIds = activeStudents.map((s) => s.StudentID);
        if (validIds.length === 0) {
          return { error: "No eligible active students found to assign", status: 400 as const };
        }

        const alreadyAssigned = await tx.studentMentors.findMany({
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

        await tx.studentMentors.createMany({
          data: toCreateIds.map((studentId) => ({
            StudentMentorSID: generateUniqueSID(SchemaCodes.StudentMentor),
            CollegeID: user.CollegeID,
            MentorID: mentor.MentorID,
            StudentID: studentId,
            Description: description || null,
            FromDate: parsedFromDate,
            ToDate: parsedToDate,
          })),
        });

        return {
          assignedCount: toCreateIds.length,
          skippedCount: uniqueStudentSids.length - toCreateIds.length,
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

    const { mentorSid, studentSid, fromDate, toDate, description } = parsed.data;
    const parsedFromDate = new Date(fromDate);
    const parsedToDate = toDate ? new Date(toDate) : null;

    const now = new Date();
    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "StudentID" FROM "Students" WHERE "StudentSID" = ${studentSid} AND "CollegeID" = ${user.CollegeID} FOR UPDATE`;

      const [student, mentor] = await Promise.all([
        tx.students.findFirst({
          where: { StudentSID: studentSid, CollegeID: user.CollegeID },
          select: { StudentID: true, ActivityStatusID: true },
        }),
        tx.mentors.findFirst({
          where: { MentorSID: mentorSid, CollegeID: user.CollegeID },
          select: { MentorID: true },
        }),
      ]);

      if (!student || !mentor) {
        return { error: "Student or Mentor not found in your college", status: 404 as const };
      }

      if (student.ActivityStatusID === ActivityStatusIds.INACTIVE) {
        return { error: "Cannot assign a mentor to an inactive student", status: 400 as const };
      }

      const existingActive = await tx.studentMentors.findFirst({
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

      const created = await tx.studentMentors.create({
        data: {
          StudentMentorSID: generateUniqueSID(SchemaCodes.StudentMentor),
          CollegeID: user.CollegeID,
          MentorID: mentor.MentorID,
          StudentID: student.StudentID,
          Description: description || null,
          FromDate: parsedFromDate,
          ToDate: parsedToDate,
        },
        select: {
          StudentMentorSID: true,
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

    const mappingCheck = await checkFeatureAccess(
      user.CollegeID,
      "featMentorMapping",
      "Mentor Assignment & Mapping"
    );
    if (!mappingCheck.allowed) {
      return NextResponse.json(
        { success: false, message: mappingCheck.message },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = UpdateMentorshipDatesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { studentMentorSid, fromDate, toDate, description } = parsed.data;

    const existing = await prisma.studentMentors.findFirst({
      where: {
        StudentMentorSID: studentMentorSid,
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

    const updated = await prisma.studentMentors.update({
      where: { StudentMentorID: existing.StudentMentorID },
      data: {
        FromDate: new Date(fromDate),
        ToDate: toDate ? new Date(toDate) : null,
        ...(description !== undefined ? { Description: description || null } : {}),
      },
      select: {
        StudentMentorSID: true,
        FromDate: true,
        ToDate: true,
        Description: true,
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

    if (Array.isArray(body?.studentMentorSids)) {
      const uniqueSids = Array.from(
        new Set(
          body.studentMentorSids
            .map((sid: unknown) => (typeof sid === "string" ? sid.trim() : ""))
            .filter((sid: string) => isValidSID(sid, SchemaCodes.StudentMentor))
        )
      ) as string[];

      if (uniqueSids.length === 0) {
        return NextResponse.json(
          { success: false, message: "Please select at least one mentorship to end." },
          { status: 400 }
        );
      }
      if (uniqueSids.length > 200) {
        return NextResponse.json(
          { success: false, message: "You can end up to 200 mentorships at a time." },
          { status: 400 }
        );
      }

      const result = await prisma.studentMentors.updateMany({
        where: {
          StudentMentorSID: { in: uniqueSids },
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

    const studentMentorSid =
      typeof body?.studentMentorSid === "string" ? body.studentMentorSid.trim() : "";

    if (!isValidSID(studentMentorSid, SchemaCodes.StudentMentor)) {
      return NextResponse.json(
        { message: "Valid StudentMentorSID is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.studentMentors.findFirst({
      where: {
        StudentMentorSID: studentMentorSid,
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

    await prisma.studentMentors.update({
      where: { StudentMentorID: existing.StudentMentorID },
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

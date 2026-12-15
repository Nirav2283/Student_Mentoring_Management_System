import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { ActivityStatusIds } from "@/app/lib/schemaCodes";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const user = await getSessionUser();

    if (!user || user.Role !== "MENTOR") {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const mentor = await prisma.mentors.findFirst({
      where: { UserID: user.UserID, CollegeID: user.CollegeID },
    });

    if (!mentor) {
      return NextResponse.json(
        { success: false, message: "Mentor record not found" },
        { status: 404 }
      );
    }

    const now = new Date();
    const assignedStudents = await prisma.studentMentors.findMany({
      where: {
        MentorID: mentor.MentorID,
        CollegeID: user.CollegeID,
        FromDate: { lte: now },
        Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
        OR: [{ ToDate: null }, { ToDate: { gt: now } }],
      },
      include: {
        Student: {
          include: {
            Department: { select: { DepartmentName: true } },
            User: { select: { Name: true } },
          },
        },
      },
    });

    const students = assignedStudents.map((mapping) => ({
      StudentSID: mapping.Student.StudentSID,
      StudentName: mapping.Student.User.Name,
      Department: mapping.Student.Department?.DepartmentName || "Unassigned",
      ParentMobileNo: mapping.Student.ParentMobileNo ?? null,
      StudentMentorSID: mapping.StudentMentorSID,
      ToDate: mapping.ToDate ? mapping.ToDate.toISOString().split("T")[0] : null,
    }));

    return NextResponse.json({ success: true, students });
  } catch (error: unknown) {
    console.error("Error fetching mentor students:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch students" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || user.Role !== "MENTOR") {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const studentMentorId = Number(searchParams.get("studentMentorId"));

    if (!studentMentorId || Number.isNaN(studentMentorId)) {
      return NextResponse.json(
        { success: false, message: "Valid studentMentorId is required" },
        { status: 400 }
      );
    }

    const mentor = await prisma.mentor.findFirst({
      where: { UserID: user.UserID, CollegeID: user.CollegeID },
      select: { MentorID: true },
    });

    const assignment = await prisma.studentmentor.findUnique({
      where: { StudentMentorID: studentMentorId },
      select: {
        StudentMentorID: true,
        StudentID: true,
        MentorID: true,
        CollegeID: true,
      },
    });

    if (!mentor || !assignment || assignment.MentorID !== mentor.MentorID || assignment.CollegeID !== user.CollegeID) {
      return NextResponse.json(
        { success: false, message: "Unauthorized access to student assignment" },
        { status: 403 }
      );
    }

    const intake = await prisma.prementoringintake.findFirst({
      where: {
        StudentID: assignment.StudentID,
        CollegeID: assignment.CollegeID,
        IsConsumed: false,
      },
      orderBy: { CreatedAt: "desc" },
      select: {
        IntakeID: true,
        Transcript: true,
        MentoringMeetingAgenda: true,
        IssuesDiscussed: true,
        StudentSummary: true,
        StressLevel: true,
        LearnerType: true,
        CreatedAt: true,
      },
    });

    return NextResponse.json({ success: true, intake });
  } catch (error) {
    console.error("Error fetching mentor pre-mentoring intake:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load pre-mentoring details" },
      { status: 500 }
    );
  }
}

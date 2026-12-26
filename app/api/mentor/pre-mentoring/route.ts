import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import {
  LearnerTypeCodeById,
  SchemaCodes,
  StressLevelCodeById,
  isValidSID,
} from "@/app/lib/schemaCodes";

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || user.Role !== "MENTOR") {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const voiceCheck = await checkFeatureAccess(
      user.CollegeID,
      "aiVoiceCheckIn",
      "AI Voice Pre-Mentoring"
    );
    if (!voiceCheck.allowed) {
      return NextResponse.json(
        { success: false, message: voiceCheck.message },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const studentMentorSid = searchParams.get("studentMentorSid")?.trim();

    if (!isValidSID(studentMentorSid, SchemaCodes.StudentMentor)) {
      return NextResponse.json(
        { success: false, message: "Valid studentMentorSid is required" },
        { status: 400 }
      );
    }

    const mentor = await prisma.mentors.findFirst({
      where: { UserID: user.UserID, CollegeID: user.CollegeID },
      select: { MentorID: true },
    });

    const assignment = await prisma.studentMentors.findUnique({
      where: { StudentMentorSID: studentMentorSid },
      select: {
        StudentMentorID: true,
        StudentID: true,
        MentorID: true,
        CollegeID: true,
      },
    });

    if (
      !mentor ||
      !assignment ||
      assignment.MentorID !== mentor.MentorID ||
      assignment.CollegeID !== user.CollegeID
    ) {
      return NextResponse.json(
        { success: false, message: "Unauthorized access to student assignment" },
        { status: 403 }
      );
    }

    const rawIntake = await prisma.preMentoringIntakes.findFirst({
      where: {
        StudentID: assignment.StudentID,
        CollegeID: assignment.CollegeID,
        ConsumedSessionID: null,
      },
      orderBy: { CreatedAt: "desc" },
      select: {
        IntakeSID: true,
        Transcript: true,
        MentoringMeetingAgenda: true,
        IssuesDiscussed: true,
        StudentSummary: true,
        StressLevelID: true,
        LearnerTypeID: true,
        CreatedAt: true,
      },
    });

    const intake = rawIntake
      ? {
          IntakeSID: rawIntake.IntakeSID,
          Transcript: rawIntake.Transcript,
          MentoringMeetingAgenda: rawIntake.MentoringMeetingAgenda,
          IssuesDiscussed: rawIntake.IssuesDiscussed,
          StudentSummary: rawIntake.StudentSummary,
          StressLevel: rawIntake.StressLevelID
            ? StressLevelCodeById[rawIntake.StressLevelID] ?? null
            : null,
          LearnerType: rawIntake.LearnerTypeID
            ? LearnerTypeCodeById[rawIntake.LearnerTypeID] ?? null
            : null,
          CreatedAt: rawIntake.CreatedAt,
        }
      : null;

    return NextResponse.json({ success: true, intake });
  } catch (error) {
    console.error("Error fetching mentor pre-mentoring intake:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load pre-mentoring details" },
      { status: 500 }
    );
  }
}

import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { sendHighStressOrAbsentAlert } from "@/app/lib/mentoringAlertsMail";
import { NextResponse } from "next/server";
import { MentoringSessionSchema, formatZodErrorMessage } from "@/app/lib/validation";
import {
  AccountStatusIds,
  ActivityStatusIds,
  AttendanceStatusIds,
  LearnerTypeIds,
  RoleIds,
  SchemaCodes,
  StressLevelIds,
  generateUniqueSID,
} from "@/app/lib/schemaCodes";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();

    if (!user || user.Role !== "MENTOR") {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = MentoringSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const {
      StudentMentorSID,
      DateOfMentoring,
      ScheduledMeetingDate,
      IssuesDiscussed,
      MentoringMeetingAgenda,
      AttendanceStatus,
      AbsentRemarks,
      IsParentPresent,
      ParentName,
      ParentsOpinion,
      LearnerType,
      StaffOpinion,
      StressLevel,
      Description,
      NextMentoringDate,
      IntakeSID,
    } = parsed.data;

    const mentor = await prisma.mentors.findFirst({
      where: { UserID: user.UserID, CollegeID: user.CollegeID },
    });

    const assignment = await prisma.studentMentors.findUnique({
      where: { StudentMentorSID },
      include: {
        Student: {
          select: {
            ActivityStatusID: true,
            EnrollmentNo: true,
            Department: { select: { DepartmentName: true } },
            CurrentSem: true,
            User: { select: { Name: true, Email: true } },
          },
        },
        Mentor: {
          select: {
            User: { select: { Name: true, Email: true } },
          },
        },
        College: {
          select: {
            CollegeName: true,
          },
        },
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

    if (assignment.Student.ActivityStatusID === ActivityStatusIds.INACTIVE) {
      return NextResponse.json(
        { success: false, message: "Cannot record a session for an inactive student" },
        { status: 400 }
      );
    }

    if (assignment.FromDate > new Date()) {
      return NextResponse.json(
        {
          success: false,
          message: "Cannot record a session for an upcoming mentorship before its start date",
        },
        { status: 400 }
      );
    }

    if (NextMentoringDate && assignment.ToDate) {
      const nextDate = new Date(NextMentoringDate);
      const pairingEnd = new Date(assignment.ToDate);
      pairingEnd.setHours(23, 59, 59, 999);
      if (nextDate > pairingEnd) {
        return NextResponse.json(
          {
            success: false,
            message: `Next mentoring date cannot be after pairing end date (${assignment.ToDate.toISOString().split("T")[0]})`,
          },
          { status: 400 }
        );
      }
    }

    const session = await prisma.$transaction(async (tx) => {
      if (IntakeSID) {
        const unconsumed = await tx.preMentoringIntakes.findFirst({
          where: {
            IntakeSID,
            StudentID: assignment.StudentID,
            CollegeID: assignment.CollegeID,
            ConsumedSessionID: null,
          },
          select: { IntakeID: true },
        });
        if (!unconsumed) {
          throw new Error("INTAKE_ALREADY_CONSUMED");
        }
      }

      const createdSession = await tx.mentoringSessions.create({
        data: {
          StudentMentoringSID: generateUniqueSID(SchemaCodes.MentoringSession),
          StudentMentorID: assignment.StudentMentorID,
          DateOfMentoring: new Date(DateOfMentoring),
          ScheduledMeetingDate: ScheduledMeetingDate ? new Date(ScheduledMeetingDate) : null,
          IssuesDiscussed: IssuesDiscussed ?? null,
          MentoringMeetingAgenda: MentoringMeetingAgenda ?? null,
          AttendanceStatusID: AttendanceStatusIds[AttendanceStatus],
          AbsentRemarks: AbsentRemarks ?? null,
          IsParentPresent: IsParentPresent ? 1 : 0,
          ParentName: ParentName ?? null,
          ParentsOpinion: ParentsOpinion ?? null,
          LearnerTypeID: LearnerTypeIds[LearnerType],
          StaffOpinion: StaffOpinion ?? null,
          StressLevelID: StressLevelIds[StressLevel],
          Description: Description ?? null,
          NextMentoringDate: NextMentoringDate ? new Date(NextMentoringDate) : null,
        },
      });

      // If a session is taken early (before a previously scheduled NextMentoringDate),
      // clear that superseded future date on prior sessions so the student is removed
      // from upcoming mentoring lists/counts.
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      await tx.mentoringSessions.updateMany({
        where: {
          StudentMentorID: assignment.StudentMentorID,
          StudentMentoringID: { not: createdSession.StudentMentoringID },
          NextMentoringDate: { gte: todayStart },
        },
        data: {
          NextMentoringDate: null,
        },
      });

      if (IntakeSID) {
        const claimedIntake = await tx.preMentoringIntakes.updateMany({
          where: {
            IntakeSID,
            StudentID: assignment.StudentID,
            CollegeID: assignment.CollegeID,
            ConsumedSessionID: null,
          },
          data: {
            ConsumedSessionID: createdSession.StudentMentoringID,
          },
        });

        if (claimedIntake.count !== 1) {
          throw new Error("INTAKE_ALREADY_CONSUMED");
        }
      }

      return createdSession;
    });

    let alertResult = null;
    if (StressLevel === "HIGH" || AttendanceStatus === "ABSENT") {
      try {
        const admins = await prisma.users.findMany({
          where: {
            CollegeID: assignment.CollegeID,
            RoleID: RoleIds.ADMIN,
            AccountStatusID: { not: AccountStatusIds.SUSPENDED },
          },
          select: { Email: true },
        });

        const adminEmails = admins.map((a) => a.Email).filter(Boolean);

        alertResult = await sendHighStressOrAbsentAlert({
          adminEmails,
          collegeName: assignment.College?.CollegeName || "Your College",
          studentName: assignment.Student.User.Name,
          enrollmentNo: assignment.Student.EnrollmentNo,
          department: assignment.Student.Department?.DepartmentName || null,
          semester: assignment.Student.CurrentSem,
          studentEmail: assignment.Student.User.Email,
          mentorName: assignment.Mentor.User.Name,
          mentorEmail: assignment.Mentor.User.Email,
          dateOfMentoring: session.DateOfMentoring,
          nextMentoringDate: session.NextMentoringDate,
          attendanceStatus: AttendanceStatus,
          stressLevel: StressLevel,
          issuesDiscussed: session.IssuesDiscussed,
          absentRemarks: session.AbsentRemarks,
          staffOpinion: session.StaffOpinion,
        });
      } catch (alertErr) {
        console.error("Failed sending high stress / absent alert:", alertErr);
      }
    }

    return NextResponse.json({
      success: true,
      session: {
        StudentMentoringSID: session.StudentMentoringSID,
      },
      alertSent: Boolean(alertResult && (alertResult.adminEmailsSent > 0 || alertResult.studentEmailSent)),
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "INTAKE_ALREADY_CONSUMED") {
      return NextResponse.json(
        { success: false, message: "Pre-mentoring intake has already been used for another session." },
        { status: 409 }
      );
    }
    console.error("Error recording session:", error);
    return NextResponse.json(
      { success: false, message: "Failed to record session" },
      { status: 500 }
    );
  }
}

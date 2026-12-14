import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { sendHighStressOrAbsentAlert } from "@/app/lib/mentoringAlertsMail";
import { NextResponse } from "next/server";
import { studentmentoring_AttendanceStatus, studentmentoring_LearnerType, studentmentoring_StressLevel } from "@/app/generated/prisma/client";
import { MentoringSessionSchema, formatZodErrorMessage } from "@/app/lib/validation";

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
            StudentMentorID,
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
            IntakeID,
        } = parsed.data;


        const mentor = await prisma.mentor.findFirst({
            where: { UserID: user.UserID, CollegeID: user.CollegeID },
        });

        const assignment = await prisma.studentmentor.findUnique({
            where: { StudentMentorID },
            include: {
                student: {
                    select: {
                        Status: true,
                        StudentName: true,
                        EnrollmentNo: true,
                        department: { select: { DepartmentName: true } },
                        CurrentSem: true,
                        EmailAddress: true,
                    },
                },
                mentor: {
                    select: {
                        MentorName: true,
                        EmailAddress: true,
                    },
                },
                college: {
                    select: {
                        CollegeName: true,
                    },
                },
            },
        });

        if (!mentor || !assignment || assignment.MentorID !== mentor.MentorID || assignment.CollegeID !== user.CollegeID) {
            return NextResponse.json(
                { success: false, message: "Unauthorized access to student assignment" },
                { status: 403 }
            );
        }

        if (assignment.student.Status === false) {
            return NextResponse.json(
                { success: false, message: "Cannot record a session for an inactive student" },
                { status: 400 }
            );
        }

        if (assignment.FromDate > new Date()) {
            return NextResponse.json(
                { success: false, message: "Cannot record a session for an upcoming mentorship before its start date" },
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
            if (IntakeID) {
                const claimedIntake = await tx.prementoringintake.updateMany({
                    where: {
                        IntakeID,
                        StudentID: assignment.StudentID,
                        CollegeID: assignment.CollegeID,
                        IsConsumed: false,
                    },
                    data: {
                        IsConsumed: true,
                    },
                });

                if (claimedIntake.count !== 1) {
                    throw new Error("INTAKE_ALREADY_CONSUMED");
                }
            }

            const createdSession = await tx.studentmentoring.create({
                data: {
                    StudentMentorID,
                    DateOfMentoring: new Date(DateOfMentoring),
                    ScheduledMeetingDate: ScheduledMeetingDate ? new Date(ScheduledMeetingDate) : null,
                    IssuesDiscussed: IssuesDiscussed ?? null,
                    MentoringMeetingAgenda: MentoringMeetingAgenda ?? null,
                    AttendanceStatus: AttendanceStatus as studentmentoring_AttendanceStatus,
                    AbsentRemarks: AbsentRemarks ?? null,
                    IsParentPresent: !!IsParentPresent,
                    ParentName: ParentName ?? null,
                    ParentsOpinion: ParentsOpinion ?? null,
                    LearnerType: LearnerType as studentmentoring_LearnerType,
                    StaffOpinion: StaffOpinion ?? null,
                    StressLevel: StressLevel as studentmentoring_StressLevel,
                    Description: Description ?? null,
                    NextMentoringDate: NextMentoringDate ? new Date(NextMentoringDate) : null,
                },
            });

            if (IntakeID) {
                await tx.prementoringintake.updateMany({
                    where: {
                        IntakeID,
                        StudentID: assignment.StudentID,
                        CollegeID: assignment.CollegeID,
                    },
                    data: {
                        ConsumedSessionID: createdSession.StudentMentoringID,
                    },
                });
            }

            return createdSession;
        });

        let alertResult = null;
        if (StressLevel === "HIGH" || AttendanceStatus === "ABSENT") {
            try {
                const admins = await prisma.users.findMany({
                    where: {
                        CollegeID: assignment.CollegeID,
                        Role: "ADMIN",
                        OR: [{ IsActive: true }, { IsActive: null }],
                    },
                    select: { Email: true },
                });

                const adminEmails = admins.map((a) => a.Email).filter(Boolean);

                alertResult = await sendHighStressOrAbsentAlert({
                    adminEmails,
                    collegeName: assignment.college?.CollegeName || "Your College",
                    studentName: assignment.student.StudentName,
                    enrollmentNo: assignment.student.EnrollmentNo,
                    department: assignment.student.department?.DepartmentName || null,
                    semester: assignment.student.CurrentSem,
                    studentEmail: assignment.student.EmailAddress,
                    mentorName: assignment.mentor.MentorName,
                    mentorEmail: assignment.mentor.EmailAddress,
                    dateOfMentoring: session.DateOfMentoring,
                    nextMentoringDate: session.NextMentoringDate,
                    attendanceStatus: session.AttendanceStatus,
                    stressLevel: session.StressLevel,
                    issuesDiscussed: session.IssuesDiscussed,
                    absentRemarks: session.AbsentRemarks,
                    staffOpinion: session.StaffOpinion,
                });
            } catch (alertError) {
                console.error("Failed while dispatching mentoring alert:", alertError);
            }
        }

        return NextResponse.json({ success: true, session, alertResult });
    } catch (error: any) {
        if (error?.message === "INTAKE_ALREADY_CONSUMED") {
            return NextResponse.json(
                { success: false, message: "This pre-mentoring brief was already used for another session." },
                { status: 409 }
            );
        }
        console.error("Error recording session:", error);
        return NextResponse.json(
            { success: false, message: "Failed to record session. Please try again." },
            { status: 500 }
        );
    }
}

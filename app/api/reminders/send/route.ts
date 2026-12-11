import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { sendMeetingReminderEmail } from "@/app/lib/mentoringAlertsMail";

function clampDays(value: unknown): number {
  const num = Number(value);
  if (Number.isNaN(num)) return 2;
  return Math.min(Math.max(0, Math.floor(num)), 14);
}

async function authorizeRequest(req: Request): Promise<
  | { authorized: true; collegeId: number | null }
  | { authorized: false }
> {
  const user = await getSessionUser();
  if (user && user.Role === "ADMIN") {
    return { authorized: true, collegeId: user.CollegeID };
  }

  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    const cronHeader = req.headers.get("x-cron-secret");
    if (authHeader === `Bearer ${cronSecret}` || cronHeader === cronSecret) {
      return { authorized: true, collegeId: null };
    }
  }

  return { authorized: false };
}

async function handleReminders(req: Request, rawDaysAhead: unknown) {
  const auth = await authorizeRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 }
    );
  }

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return NextResponse.json(
      {
        success: false,
        message: "EMAIL_USER or EMAIL_PASS is not configured in .env.",
      },
      { status: 503 }
    );
  }

  const daysAhead = clampDays(rawDaysAhead);
  const now = new Date();
  const windowStart = new Date(now);
  windowStart.setHours(0, 0, 0, 0);

  const windowEnd = new Date(windowStart);
  windowEnd.setDate(windowEnd.getDate() + daysAhead);
  windowEnd.setHours(23, 59, 59, 999);

  const sessions = await prisma.studentmentoring.findMany({
    where: {
      studentmentor: {
        ...(auth.collegeId !== null ? { CollegeID: auth.collegeId } : {}),
        OR: [{ ToDate: null }, { ToDate: { gt: now } }],
      },
      OR: [
        {
          DateOfMentoring: null,
          AttendanceStatus: null,
          ScheduledMeetingDate: { gte: windowStart, lte: windowEnd },
        },
        { NextMentoringDate: { gte: windowStart, lte: windowEnd } },
      ],
    },
    orderBy: [{ CreatedAt: "desc" }],
    include: {
      studentmentor: {
        include: {
          student: {
            select: { StudentName: true, EmailAddress: true, Status: true },
          },
          mentor: {
            select: { MentorName: true, EmailAddress: true },
          },
          college: {
            select: { CollegeName: true },
          },
        },
      },
    },
  });

  // Deduplicate by StudentMentorID + target meeting day
  const seenKeys = new Set<string>();
  const details: Array<{
    studentName: string;
    mentorName: string;
    meetingDate: string;
    type: "Scheduled Meeting" | "Next Mentoring";
    sentTo: string[];
  }> = [];

  let emailsSent = 0;

  for (const s of sessions) {
    if (s.studentmentor.student.Status === false) continue;

    const isConducted = Boolean(s.DateOfMentoring || s.AttendanceStatus);

    const scheduledInWindow =
      !isConducted &&
      s.ScheduledMeetingDate &&
      s.ScheduledMeetingDate >= windowStart &&
      s.ScheduledMeetingDate <= windowEnd;

    const nextInWindow =
      s.NextMentoringDate &&
      s.NextMentoringDate >= windowStart &&
      s.NextMentoringDate <= windowEnd;

    const candidates: Array<{
      date: Date;
      type: "Scheduled Meeting" | "Next Mentoring";
    }> = [];

    if (nextInWindow) {
      candidates.push({
        date: s.NextMentoringDate!,
        type: "Next Mentoring",
      });
    }
    if (scheduledInWindow) {
      candidates.push({
        date: s.ScheduledMeetingDate!,
        type: "Scheduled Meeting",
      });
    }

    for (const candidate of candidates) {
      const targetDate = candidate.date;
      const dateKey = targetDate.toISOString().split("T")[0];
      const dedupKey = `${s.StudentMentorID}:${dateKey}`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      const result = await sendMeetingReminderEmail({
        studentName: s.studentmentor.student.StudentName,
        studentEmail: s.studentmentor.student.EmailAddress,
        mentorName: s.studentmentor.mentor.MentorName,
        mentorEmail: s.studentmentor.mentor.EmailAddress,
        collegeName: s.studentmentor.college?.CollegeName || "Your College",
        meetingDate: targetDate,
        dateTypeLabel: candidate.type,
        agenda: s.MentoringMeetingAgenda,
      });

      emailsSent += result.sentTo.length;
      details.push({
        studentName: s.studentmentor.student.StudentName,
        mentorName: s.studentmentor.mentor.MentorName,
        meetingDate: dateKey,
        type: candidate.type,
        sentTo: result.sentTo,
      });
    }
  }

  return NextResponse.json({
    success: true,
    daysAhead,
    matchedMeetings: details.length,
    emailsSent,
    details,
  });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  return handleReminders(req, searchParams.get("daysAhead") ?? 2);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return handleReminders(req, body?.daysAhead ?? 2);
}

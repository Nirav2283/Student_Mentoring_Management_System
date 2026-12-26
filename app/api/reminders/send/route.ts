import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import { sendMeetingReminderEmail } from "@/app/lib/mentoringAlertsMail";
import { ActivityStatusIds } from "@/app/lib/schemaCodes";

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

  if (auth.collegeId !== null) {
    const featureCheck = await checkFeatureAccess(
      auth.collegeId,
      "featEmailReminders",
      "Email Reminders"
    );
    if (!featureCheck.allowed) {
      return NextResponse.json(
        { success: false, message: featureCheck.message },
        { status: 403 }
      );
    }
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

  const sessions = await prisma.mentoringSessions.findMany({
    where: {
      StudentMentor: {
        ...(auth.collegeId !== null ? { CollegeID: auth.collegeId } : {}),
        OR: [{ ToDate: null }, { ToDate: { gt: now } }],
      },
      OR: [
        {
          DateOfMentoring: null,
          AttendanceStatusID: null,
          ScheduledMeetingDate: { gte: windowStart, lte: windowEnd },
        },
        { NextMentoringDate: { gte: windowStart, lte: windowEnd } },
      ],
    },
    orderBy: [{ CreatedAt: "desc" }],
    include: {
      StudentMentor: {
        include: {
          Student: {
            select: {
              ActivityStatusID: true,
              User: { select: { Name: true, Email: true } },
            },
          },
          Mentor: {
            select: {
              User: { select: { Name: true, Email: true } },
            },
          },
          College: {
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
    if (s.StudentMentor.Student.ActivityStatusID === ActivityStatusIds.INACTIVE) continue;

    const isConducted = Boolean(s.DateOfMentoring || s.AttendanceStatusID);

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
        studentName: s.StudentMentor.Student.User.Name,
        studentEmail: s.StudentMentor.Student.User.Email,
        mentorName: s.StudentMentor.Mentor.User.Name,
        mentorEmail: s.StudentMentor.Mentor.User.Email,
        collegeName: s.StudentMentor.College?.CollegeName || "Your College",
        meetingDate: targetDate,
        dateTypeLabel: candidate.type,
        agenda: s.MentoringMeetingAgenda,
      });

      emailsSent += result.sentTo.length;
      details.push({
        studentName: s.StudentMentor.Student.User.Name,
        mentorName: s.StudentMentor.Mentor.User.Name,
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

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import { prisma } from "@/app/lib/prisma";
import {
  ActivityStatusIds,
  generateUniqueSID,
  SchemaCodes,
} from "@/app/lib/schemaCodes";
import { sendGenericSuperAdminMail } from "@/app/lib/billingServer";
import { escapeEmailHtml } from "@/app/lib/emailTemplate";

export const dynamic = "force-dynamic";

const adminSendEmailSchema = z.object({
  audience: z.enum(["MENTORS", "STUDENTS", "CUSTOM"]),
  mentorSids: z.array(z.string().trim().min(1)).optional().default([]),
  studentSids: z.array(z.string().trim().min(1)).optional().default([]),
  customEmails: z.string().trim().optional().nullable(),
  subject: z.string().trim().min(3, "Subject is required").max(200),
  bodyHtml: z.string().trim().min(5, "Email body is required").max(30000),
});

function replaceAdminVars({
  input,
  isHtml,
  name,
  email,
  collegeName,
  department,
  supportEmail,
  website,
}: {
  input: string;
  isHtml: boolean;
  name: string;
  email: string;
  collegeName: string;
  department: string;
  supportEmail: string;
  website: string;
}) {
  const val = (v: string) => (isHtml ? escapeEmailHtml(v) : v);
  return input
    .replace(/\{\s*Name\s*\}/gi, val(name))
    .replace(/\{\s*Email\s*\}/gi, val(email))
    .replace(/\{\s*College name\s*\}/gi, val(collegeName))
    .replace(/\{\s*Department\s*\}/gi, val(department))
    .replace(/\{\s*System name\s*\}/gi, "Mentora")
    .replace(/\{\s*Support email\s*\}/gi, val(supportEmail))
    .replace(/\{\s*Website\s*\}/gi, val(website));
}

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "ADMIN" || !sessionUser.CollegeID) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const collegeId = sessionUser.CollegeID;
    const featureCheck = await checkFeatureAccess(
      collegeId,
      "featEmailReminders",
      "Email Center & Reminders"
    );
    if (!featureCheck.allowed) {
      return NextResponse.json({ error: featureCheck.message }, { status: 403 });
    }

    const [departments, mentors, students] = await Promise.all([
      prisma.departments.findMany({
        where: { CollegeID: collegeId, ActivityStatusID: ActivityStatusIds.ACTIVE },
        orderBy: { DepartmentName: "asc" },
        select: {
          DepartmentSID: true,
          DepartmentName: true,
        },
      }),
      prisma.mentors.findMany({
        where: { CollegeID: collegeId },
        orderBy: { User: { Name: "asc" } },
        select: {
          MentorSID: true,
          User: { select: { Name: true, Email: true } },
          Department: { select: { DepartmentSID: true, DepartmentName: true } },
        },
      }),
      prisma.students.findMany({
        where: { CollegeID: collegeId, ActivityStatusID: ActivityStatusIds.ACTIVE },
        orderBy: { User: { Name: "asc" } },
        select: {
          StudentSID: true,
          EnrollmentNo: true,
          CurrentSem: true,
          User: { select: { Name: true, Email: true } },
          Department: { select: { DepartmentSID: true, DepartmentName: true } },
        },
      }),
    ]);

    return NextResponse.json({
      departments,
      mentors: mentors.map((m) => ({
        sid: m.MentorSID,
        name: m.User.Name,
        email: m.User.Email,
        departmentSid: m.Department?.DepartmentSID || "",
        departmentName: m.Department?.DepartmentName || "Unassigned",
      })),
      students: students.map((s) => ({
        sid: s.StudentSID,
        name: s.User.Name,
        email: s.User.Email,
        enrollmentNo: s.EnrollmentNo,
        currentSem: s.CurrentSem,
        departmentSid: s.Department?.DepartmentSID || "",
        departmentName: s.Department?.DepartmentName || "Unassigned",
      })),
      collegeName: sessionUser.college?.CollegeName || "College",
    });
  } catch (error) {
    console.error("Failed to fetch admin email recipients:", error);
    return NextResponse.json(
      { error: "Failed to load recipients" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "ADMIN" || !sessionUser.CollegeID) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = adminSendEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const collegeId = sessionUser.CollegeID;
    const featureCheck = await checkFeatureAccess(
      collegeId,
      "featEmailReminders",
      "Email Center & Reminders"
    );
    if (!featureCheck.allowed) {
      return NextResponse.json({ error: featureCheck.message }, { status: 403 });
    }
    const collegeName = sessionUser.college?.CollegeName || "College";
    const origin =
      process.env.WEB_URL?.replace(/\/+$/, "") ||
      request.nextUrl.origin.replace(/\/+$/, "");
    const supportEmail = sessionUser.Email || process.env.EMAIL_USER || "support@mentora.app";

    type RecipientTarget = {
      email: string;
      name: string;
      department: string;
      eventType: string;
    };

    const targets: RecipientTarget[] = [];

    if (data.audience === "MENTORS") {
      if (!data.mentorSids.length) {
        return NextResponse.json(
          { error: "Please select at least one mentor" },
          { status: 400 }
        );
      }
      const rows = await prisma.mentors.findMany({
        where: { CollegeID: collegeId, MentorSID: { in: data.mentorSids } },
        select: {
          User: { select: { Name: true, Email: true } },
          Department: { select: { DepartmentName: true } },
        },
      });
      for (const m of rows) {
        if (m.User.Email && z.string().email().safeParse(m.User.Email).success) {
          targets.push({
            email: m.User.Email.toLowerCase(),
            name: m.User.Name,
            department: m.Department?.DepartmentName || "General",
            eventType: "ADMIN_MENTOR_EMAIL",
          });
        }
      }
    } else if (data.audience === "STUDENTS") {
      if (!data.studentSids.length) {
        return NextResponse.json(
          { error: "Please select at least one student" },
          { status: 400 }
        );
      }
      const rows = await prisma.students.findMany({
        where: { CollegeID: collegeId, StudentSID: { in: data.studentSids } },
        select: {
          User: { select: { Name: true, Email: true } },
          Department: { select: { DepartmentName: true } },
        },
      });
      for (const s of rows) {
        if (s.User.Email && z.string().email().safeParse(s.User.Email).success) {
          targets.push({
            email: s.User.Email.toLowerCase(),
            name: s.User.Name,
            department: s.Department?.DepartmentName || "General",
            eventType: "ADMIN_STUDENT_EMAIL",
          });
        }
      }
    } else {
      const rawList = (data.customEmails || "")
        .split(/[,;\n]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const uniqueEmails = Array.from(new Set(rawList));
      const invalid = uniqueEmails.filter(
        (e) => !z.string().email().safeParse(e).success
      );
      if (uniqueEmails.length === 0 || invalid.length > 0) {
        return NextResponse.json(
          {
            error:
              invalid.length > 0
                ? `Invalid email address: ${invalid[0]}`
                : "Please enter at least one valid email address",
          },
          { status: 400 }
        );
      }
      for (const em of uniqueEmails) {
        targets.push({
          email: em,
          name: "Member",
          department: "General",
          eventType: "ADMIN_CUSTOM_EMAIL",
        });
      }
    }

    if (targets.length === 0) {
      return NextResponse.json(
        { error: "No valid recipient email addresses found" },
        { status: 400 }
      );
    }

    let sentCount = 0;
    const failed: Array<{ email: string; error: string }> = [];

    for (const target of targets) {
      const finalSubject = replaceAdminVars({
        input: data.subject,
        isHtml: false,
        name: target.name,
        email: target.email,
        collegeName,
        department: target.department,
        supportEmail,
        website: origin,
      });

      const finalBodyHtml = replaceAdminVars({
        input: data.bodyHtml,
        isHtml: true,
        name: target.name,
        email: target.email,
        collegeName,
        department: target.department,
        supportEmail,
        website: origin,
      });

      try {
        await sendGenericSuperAdminMail({
          to: target.email,
          subject: finalSubject,
          bodyHtml: finalBodyHtml,
        });

        await prisma.notificationOutbox.create({
          data: {
            OutboxSID: generateUniqueSID(SchemaCodes.NotificationOutbox),
            DedupeKey: generateUniqueSID("DED"),
            CollegeID: collegeId,
            EventType: target.eventType,
            RecipientEmail: target.email,
            Payload: {
              audience: data.audience,
              recipientName: target.name,
              department: target.department,
              collegeName,
              subject: finalSubject,
              sentBy: sessionUser.Name,
            },
            Status: "SENT",
            SentAt: new Date(),
            UpdatedAt: new Date(),
          },
        });
        sentCount += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Send failed";
        failed.push({ email: target.email, error: message });
        await prisma.notificationOutbox.create({
          data: {
            OutboxSID: generateUniqueSID(SchemaCodes.NotificationOutbox),
            DedupeKey: generateUniqueSID("DED"),
            CollegeID: collegeId,
            EventType: target.eventType,
            RecipientEmail: target.email,
            Payload: {
              audience: data.audience,
              recipientName: target.name,
              department: target.department,
              collegeName,
              subject: finalSubject,
              sentBy: sessionUser.Name,
            },
            Status: "FAILED",
            LastError: message,
            UpdatedAt: new Date(),
          },
        });
      }
    }

    return NextResponse.json({
      success: sentCount > 0,
      sentCount,
      failedCount: failed.length,
      failed,
    });
  } catch (error) {
    console.error("Failed to send admin emails:", error);
    return NextResponse.json(
      { error: "Failed to send email. Check email credentials or try again." },
      { status: 500 }
    );
  }
}

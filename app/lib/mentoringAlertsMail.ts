import nodemailer from "nodemailer";
import {
  mentoraEmailTemplate,
  mentoraField,
  mentoraInfoBox,
} from "./emailTemplate";

function escapeHtml(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatReadableDate(date: Date | null | undefined): string {
  if (!date) return "Not specified";
  return date.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function createTransporter() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

export interface HighStressOrAbsentAlertInput {
  adminEmails: string[];
  collegeName: string;
  studentName: string;
  enrollmentNo: string;
  department?: string | null;
  semester?: number | null;
  studentEmail?: string | null;
  mentorName: string;
  mentorEmail?: string | null;
  dateOfMentoring: Date | null;
  nextMentoringDate: Date | null;
  attendanceStatus: "PRESENT" | "ABSENT" | null;
  stressLevel: "LOW" | "MEDIUM" | "HIGH" | null;
  issuesDiscussed?: string | null;
  absentRemarks?: string | null;
  staffOpinion?: string | null;
}

export interface AlertSendResult {
  adminEmailsSent: number;
  studentEmailSent: boolean;
  skippedReason?: string;
}

/**
 * Notifies college admins (and optionally the student when absent)
 * whenever a mentoring session is logged with HIGH stress or ABSENT attendance.
 */
export async function sendHighStressOrAbsentAlert(
  input: HighStressOrAbsentAlertInput
): Promise<AlertSendResult> {
  const isHighStress = input.stressLevel === "HIGH";
  const isAbsent = input.attendanceStatus === "ABSENT";

  if (!isHighStress && !isAbsent) {
    return { adminEmailsSent: 0, studentEmailSent: false };
  }

  const transporter = createTransporter();
  if (!transporter) {
    console.warn("Skipping mentoring alert email: EMAIL_USER or EMAIL_PASS is not set.");
    return {
      adminEmailsSent: 0,
      studentEmailSent: false,
      skippedReason: "Email credentials not configured",
    };
  }

  const uniqueAdmins = Array.from(
    new Set(input.adminEmails.map((e) => e.trim()).filter(Boolean))
  );

  const alertTitle =
    isHighStress && isAbsent
      ? "High Stress & Absentee Alert"
      : isHighStress
        ? "High Stress Alert"
        : "Student Absent Alert";

  const badgeColor = isHighStress ? "#dc2626" : "#d97706";
  const badgeBg = isHighStress ? "#fef2f2" : "#fffbeb";

  let adminEmailsSent = 0;

  if (uniqueAdmins.length > 0) {
    const adminHtml = mentoraEmailTemplate({
      preheader: `${alertTitle}: ${input.studentName} (${input.enrollmentNo})`,
      body: `
        <div style="height:4px; background:${badgeColor};"></div>
        <div style="padding:36px 32px;">
          <div style="display:inline-block; padding:4px 12px; border-radius:999px; background:${badgeBg}; color:${badgeColor}; font-size:11px; font-weight:800; letter-spacing:0.06em; text-transform:uppercase; margin-bottom:14px; font-family:'Segoe UI',Arial,sans-serif;">
            ${escapeHtml(alertTitle)}
          </div>
          <h1 style="margin:0 0 8px; font-size:22px; font-weight:800; color:#1a1a1a; font-family:'Segoe UI',Arial,sans-serif;">
            Immediate Attention Recommended
          </h1>
          <p style="margin:0 0 20px; font-size:14px; color:#6b7280; line-height:1.6; font-family:'Segoe UI',Arial,sans-serif;">
            A mentoring session at <strong>${escapeHtml(input.collegeName)}</strong> was logged with flags requiring follow-up.
          </p>

          ${mentoraInfoBox(`
            ${mentoraField("Student", `${escapeHtml(input.studentName)} (${escapeHtml(input.enrollmentNo)})`)}
            ${mentoraField(
              "Department & Semester",
              `${escapeHtml(input.department || "N/A")} — Sem ${input.semester ?? "N/A"}`
            )}
            ${mentoraField("Mentor", escapeHtml(input.mentorName))}
            ${mentoraField("Session Date", formatReadableDate(input.dateOfMentoring))}
            ${mentoraField("Attendance Status", escapeHtml(input.attendanceStatus || "N/A"))}
            ${mentoraField("Stress Level", escapeHtml(input.stressLevel || "N/A"))}
            ${
              input.nextMentoringDate
                ? mentoraField("Next Mentoring Date", formatReadableDate(input.nextMentoringDate))
                : ""
            }
          `)}

          ${
            input.issuesDiscussed || input.absentRemarks || input.staffOpinion
              ? `<div style="background:#f9fafb; border:1px solid #e5e7eb; border-radius:10px; padding:16px; margin-top:16px; font-size:13px; color:#374151; line-height:1.6; font-family:'Segoe UI',Arial,sans-serif;">
                  ${input.issuesDiscussed ? `<p style="margin:0 0 8px;"><strong>Issues Discussed:</strong> ${escapeHtml(input.issuesDiscussed)}</p>` : ""}
                  ${input.absentRemarks ? `<p style="margin:0 0 8px;"><strong>Absent Remarks:</strong> ${escapeHtml(input.absentRemarks)}</p>` : ""}
                  ${input.staffOpinion ? `<p style="margin:0;"><strong>Mentor Remarks:</strong> ${escapeHtml(input.staffOpinion)}</p>` : ""}
                </div>`
              : ""
          }
        </div>
      `,
    });

    try {
      await transporter.sendMail({
        from: `"Mentora Alerts" <${process.env.EMAIL_USER}>`,
        to: uniqueAdmins.join(", "),
        subject: `[Mentora ${alertTitle}] ${input.studentName} (${input.enrollmentNo})`,
        html: adminHtml,
      });
      adminEmailsSent = uniqueAdmins.length;
    } catch (error) {
      console.error("Failed to send admin mentoring alert email:", error);
    }
  }

  let studentEmailSent = false;
  if (isAbsent && input.studentEmail) {
    const studentHtml = mentoraEmailTemplate({
      preheader: `Missed Mentoring Session Notice — ${formatReadableDate(input.dateOfMentoring)}`,
      body: `
        <div style="height:4px; background:linear-gradient(90deg, #f5c518 0%, #f59e0b 100%);"></div>
        <div style="padding:36px 32px;">
          <h1 style="margin:0 0 8px; font-size:22px; font-weight:800; color:#1a1a1a; font-family:'Segoe UI',Arial,sans-serif;">
            Missed Mentoring Session Notice
          </h1>
          <p style="margin:0 0 20px; font-size:14px; color:#6b7280; line-height:1.6; font-family:'Segoe UI',Arial,sans-serif;">
            Hi ${escapeHtml(input.studentName)}, your mentoring session on <strong>${formatReadableDate(input.dateOfMentoring)}</strong> with <strong>${escapeHtml(input.mentorName)}</strong> was marked as <strong>ABSENT</strong>.
          </p>

          ${mentoraInfoBox(`
            ${mentoraField("Mentor", escapeHtml(input.mentorName))}
            ${
              input.absentRemarks
                ? mentoraField("Remarks", escapeHtml(input.absentRemarks))
                : ""
            }
            ${mentoraField("Next Mentoring Date", formatReadableDate(input.nextMentoringDate))}
          `)}

          <p style="margin:0; font-size:13px; color:#6b7280; line-height:1.6; font-family:'Segoe UI',Arial,sans-serif;">
            Please connect with your mentor${input.mentorEmail ? ` (${escapeHtml(input.mentorEmail)})` : ""} if you need to reschedule.
          </p>
        </div>
      `,
    });

    try {
      await transporter.sendMail({
        from: `"Mentora" <${process.env.EMAIL_USER}>`,
        to: input.studentEmail,
        subject: `Missed Mentoring Session Notice (${formatReadableDate(input.dateOfMentoring)})`,
        html: studentHtml,
      });
      studentEmailSent = true;
    } catch (error) {
      console.error("Failed to send student absence notice email:", error);
    }
  }

  return { adminEmailsSent, studentEmailSent };
}

export interface MeetingReminderInput {
  studentName: string;
  studentEmail?: string | null;
  mentorName: string;
  mentorEmail?: string | null;
  collegeName: string;
  meetingDate: Date;
  dateTypeLabel: "Scheduled Meeting" | "Next Mentoring";
  agenda?: string | null;
}

/**
 * Sends an upcoming mentoring meeting reminder to the student and mentor.
 */
export async function sendMeetingReminderEmail(
  input: MeetingReminderInput
): Promise<{ sentTo: string[] }> {
  const transporter = createTransporter();
  if (!transporter) {
    return { sentTo: [] };
  }

  const formattedDate = formatReadableDate(input.meetingDate);
  const sentTo: string[] = [];

  if (input.studentEmail) {
    const studentHtml = mentoraEmailTemplate({
      preheader: `Reminder: ${input.dateTypeLabel} on ${formattedDate} with ${input.mentorName}`,
      body: `
        <div style="height:4px; background:linear-gradient(90deg, #f5c518 0%, #f59e0b 100%);"></div>
        <div style="padding:36px 32px;">
          <h1 style="margin:0 0 8px; font-size:22px; font-weight:800; color:#1a1a1a; font-family:'Segoe UI',Arial,sans-serif;">
            Upcoming Mentoring Reminder
          </h1>
          <p style="margin:0 0 20px; font-size:14px; color:#6b7280; line-height:1.6; font-family:'Segoe UI',Arial,sans-serif;">
            Hi ${escapeHtml(input.studentName)}, this is a reminder for your upcoming mentoring session at <strong>${escapeHtml(input.collegeName)}</strong>.
          </p>

          ${mentoraInfoBox(`
            ${mentoraField(input.dateTypeLabel + " Date", formattedDate)}
            ${mentoraField("Mentor", escapeHtml(input.mentorName))}
            ${input.agenda ? mentoraField("Agenda", escapeHtml(input.agenda)) : ""}
          `)}

          <p style="margin:0; font-size:13px; color:#9ca3af; font-family:'Segoe UI',Arial,sans-serif;">
            Please be on time and review any action items from your previous session.
          </p>
        </div>
      `,
    });

    try {
      await transporter.sendMail({
        from: `"Mentora Reminders" <${process.env.EMAIL_USER}>`,
        to: input.studentEmail,
        subject: `Reminder: Mentoring Session on ${formattedDate}`,
        html: studentHtml,
      });
      sentTo.push(input.studentEmail);
    } catch (error) {
      console.error("Failed to send student meeting reminder:", error);
    }
  }

  if (input.mentorEmail) {
    const mentorHtml = mentoraEmailTemplate({
      preheader: `Reminder: Mentoring session with ${input.studentName} on ${formattedDate}`,
      body: `
        <div style="height:4px; background:linear-gradient(90deg, #f5c518 0%, #f59e0b 100%);"></div>
        <div style="padding:36px 32px;">
          <h1 style="margin:0 0 8px; font-size:22px; font-weight:800; color:#1a1a1a; font-family:'Segoe UI',Arial,sans-serif;">
            Upcoming Mentoring Session
          </h1>
          <p style="margin:0 0 20px; font-size:14px; color:#6b7280; line-height:1.6; font-family:'Segoe UI',Arial,sans-serif;">
            Hi ${escapeHtml(input.mentorName)}, you have an upcoming mentoring session scheduled.
          </p>

          ${mentoraInfoBox(`
            ${mentoraField(input.dateTypeLabel + " Date", formattedDate)}
            ${mentoraField("Student", escapeHtml(input.studentName))}
            ${input.agenda ? mentoraField("Agenda", escapeHtml(input.agenda)) : ""}
          `)}
        </div>
      `,
    });

    try {
      await transporter.sendMail({
        from: `"Mentora Reminders" <${process.env.EMAIL_USER}>`,
        to: input.mentorEmail,
        subject: `Reminder: Mentoring with ${input.studentName} on ${formattedDate}`,
        html: mentorHtml,
      });
      sentTo.push(input.mentorEmail);
    } catch (error) {
      console.error("Failed to send mentor meeting reminder:", error);
    }
  }

  return { sentTo };
}

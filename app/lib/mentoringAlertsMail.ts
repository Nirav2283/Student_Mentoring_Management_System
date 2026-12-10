import nodemailer from "nodemailer";
import {
  escapeEmailHtml,
  getMentoraLogoAttachment,
  mentoraEmailTemplate,
  mentoraField,
  mentoraInfoBox,
} from "./emailTemplate";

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
        <div style="display:inline-block; padding:4px 10px; border-radius:0; background:${badgeBg}; color:${badgeColor}; border-left:3px solid ${badgeColor}; font-size:11px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase; margin-bottom:14px;">
          ${escapeEmailHtml(alertTitle)}
        </div>
        <h1 style="margin:0 0 12px; font-size:24px; font-weight:700; color:#1d1c1d; line-height:1.25; letter-spacing:-0.02em;">
          Immediate Attention Recommended
        </h1>
        <p style="margin:0 0 20px; font-size:15px; color:#1d1c1d; line-height:1.6;">
          A mentoring session at <strong>${escapeEmailHtml(input.collegeName)}</strong> was logged with flags requiring follow-up.
        </p>

        ${mentoraInfoBox(`
          ${mentoraField("Student", `${escapeEmailHtml(input.studentName)} (${escapeEmailHtml(input.enrollmentNo)})`)}
          ${mentoraField(
            "Department & Semester",
            `${escapeEmailHtml(input.department || "N/A")} — Sem ${input.semester ?? "N/A"}`
          )}
          ${mentoraField("Mentor", escapeEmailHtml(input.mentorName))}
          ${mentoraField("Session Date", formatReadableDate(input.dateOfMentoring))}
          ${mentoraField("Attendance Status", escapeEmailHtml(input.attendanceStatus || "N/A"))}
          ${mentoraField("Stress Level", escapeEmailHtml(input.stressLevel || "N/A"))}
          ${
            input.nextMentoringDate
              ? mentoraField("Next Mentoring Date", formatReadableDate(input.nextMentoringDate))
              : ""
          }
        `)}

        ${
          input.issuesDiscussed || input.absentRemarks || input.staffOpinion
            ? `<div style="background:#f9fafb; border-left:3px solid #d1d5db; padding:14px 16px; margin-top:16px; font-size:14px; color:#1d1c1d; line-height:1.6;">
                ${input.issuesDiscussed ? `<p style="margin:0 0 8px;"><strong>Issues Discussed:</strong> ${escapeEmailHtml(input.issuesDiscussed)}</p>` : ""}
                ${input.absentRemarks ? `<p style="margin:0 0 8px;"><strong>Absent Remarks:</strong> ${escapeEmailHtml(input.absentRemarks)}</p>` : ""}
                ${input.staffOpinion ? `<p style="margin:0;"><strong>Mentor Remarks:</strong> ${escapeEmailHtml(input.staffOpinion)}</p>` : ""}
              </div>`
            : ""
        }
      `,
    });

    try {
      await transporter.sendMail({
        from: `"Mentora Alerts" <${process.env.EMAIL_USER}>`,
        to: uniqueAdmins.join(", "),
        subject: `[Mentora ${alertTitle}] ${input.studentName} (${input.enrollmentNo})`,
        html: adminHtml,
        attachments: getMentoraLogoAttachment(),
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
        <h1 style="margin:0 0 12px; font-size:24px; font-weight:700; color:#1d1c1d; line-height:1.25; letter-spacing:-0.02em;">
          Missed Mentoring Session Notice
        </h1>
        <p style="margin:0 0 20px; font-size:15px; color:#1d1c1d; line-height:1.6;">
          Hi ${escapeEmailHtml(input.studentName)}, your mentoring session on <strong>${formatReadableDate(input.dateOfMentoring)}</strong> with <strong>${escapeEmailHtml(input.mentorName)}</strong> was marked as <strong>ABSENT</strong>.
        </p>

        ${mentoraInfoBox(`
          ${mentoraField("Mentor", escapeEmailHtml(input.mentorName))}
          ${
            input.absentRemarks
              ? mentoraField("Remarks", escapeEmailHtml(input.absentRemarks))
              : ""
          }
          ${mentoraField("Next Mentoring Date", formatReadableDate(input.nextMentoringDate))}
        `)}

        <p style="margin:0; font-size:14px; color:#616061; line-height:1.6;">
          Please connect with your mentor${input.mentorEmail ? ` (${escapeEmailHtml(input.mentorEmail)})` : ""} if you need to reschedule.
        </p>
      `,
    });

    try {
      await transporter.sendMail({
        from: `"Mentora" <${process.env.EMAIL_USER}>`,
        to: input.studentEmail,
        subject: `Missed Mentoring Session Notice (${formatReadableDate(input.dateOfMentoring)})`,
        html: studentHtml,
        attachments: getMentoraLogoAttachment(),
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
        <h1 style="margin:0 0 12px; font-size:24px; font-weight:700; color:#1d1c1d; line-height:1.25; letter-spacing:-0.02em;">
          Upcoming Mentoring Reminder
        </h1>
        <p style="margin:0 0 20px; font-size:15px; color:#1d1c1d; line-height:1.6;">
          Hi ${escapeEmailHtml(input.studentName)}, this is a reminder for your upcoming mentoring session at <strong>${escapeEmailHtml(input.collegeName)}</strong>.
        </p>

        ${mentoraInfoBox(`
          ${mentoraField(input.dateTypeLabel + " Date", formattedDate)}
          ${mentoraField("Mentor", escapeEmailHtml(input.mentorName))}
          ${input.agenda ? mentoraField("Agenda", escapeEmailHtml(input.agenda)) : ""}
        `)}
      `,
      footerNote:
        "Please be on time and review any action items from your previous session.",
    });

    try {
      await transporter.sendMail({
        from: `"Mentora Reminders" <${process.env.EMAIL_USER}>`,
        to: input.studentEmail,
        subject: `Reminder: Mentoring Session on ${formattedDate}`,
        html: studentHtml,
        attachments: getMentoraLogoAttachment(),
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
        <h1 style="margin:0 0 12px; font-size:24px; font-weight:700; color:#1d1c1d; line-height:1.25; letter-spacing:-0.02em;">
          Upcoming Mentoring Session
        </h1>
        <p style="margin:0 0 20px; font-size:15px; color:#1d1c1d; line-height:1.6;">
          Hi ${escapeEmailHtml(input.mentorName)}, you have an upcoming mentoring session scheduled.
        </p>

        ${mentoraInfoBox(`
          ${mentoraField(input.dateTypeLabel + " Date", formattedDate)}
          ${mentoraField("Student", escapeEmailHtml(input.studentName))}
          ${input.agenda ? mentoraField("Agenda", escapeEmailHtml(input.agenda)) : ""}
        `)}
      `,
    });

    try {
      await transporter.sendMail({
        from: `"Mentora Reminders" <${process.env.EMAIL_USER}>`,
        to: input.mentorEmail,
        subject: `Reminder: Mentoring with ${input.studentName} on ${formattedDate}`,
        html: mentorHtml,
        attachments: getMentoraLogoAttachment(),
      });
      sentTo.push(input.mentorEmail);
    } catch (error) {
      console.error("Failed to send mentor meeting reminder:", error);
    }
  }

  return { sentTo };
}

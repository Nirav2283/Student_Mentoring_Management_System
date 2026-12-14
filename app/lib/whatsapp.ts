/**
 * Normalizes a phone number for wa.me links.
 * Defaults 10-digit local numbers to India (+91) when no country code is provided.
 */
export function formatWhatsAppNumber(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  let digits = rawPhone.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (digits.length < 10) {
    return null;
  }
  return digits;
}

export function buildWhatsAppUrl(
  rawPhone: string | null | undefined,
  message: string
): string | null {
  const formatted = formatWhatsAppNumber(rawPhone);
  if (!formatted) return null;
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}

export function buildStudentReminderMessage(params: {
  studentName: string;
  mentorName: string;
  meetingDate?: Date | string | null;
  pairingEndDate?: Date | string | null;
  isPendingReminder?: boolean;
  isAbsentFollowUp?: boolean;
}): string {
  const firstName = params.studentName.trim().split(/\s+/)[0] || params.studentName;

  if (params.isAbsentFollowUp) {
    return `Hi ${firstName}, I missed you at our recent mentoring session. Please reply with a convenient time so we can catch up soon. — ${params.mentorName}`;
  }

  if (params.isPendingReminder) {
    if (params.pairingEndDate) {
      const end = new Date(params.pairingEndDate);
      const formattedEnd = Number.isNaN(end.getTime())
        ? ""
        : end.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
      if (formattedEnd) {
        return `Hi ${firstName}, please connect with me for your pending mentoring session before ${formattedEnd}. — ${params.mentorName}`;
      }
    }
    return `Hi ${firstName}, please connect with me for your pending mentoring session as soon as possible before the end of the semester. — ${params.mentorName}`;
  }

  if (params.meetingDate) {
    const d = new Date(params.meetingDate);
    const formattedDate = Number.isNaN(d.getTime())
      ? ""
      : d.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
    if (formattedDate) {
      return `Hi ${firstName}, reminder for our mentoring session on ${formattedDate} with ${params.mentorName}. Please review any action items before we meet.`;
    }
  }

  return `Hi ${firstName}, please connect with me to schedule our upcoming mentoring check-in. — ${params.mentorName}`;
}

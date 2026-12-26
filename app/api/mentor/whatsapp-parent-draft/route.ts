import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import { z } from "zod";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import { checkRateLimit } from "@/app/lib/rateLimit";
import { formatZodErrorMessage } from "@/app/lib/validation";

export const maxDuration = 20;

const ParentDraftSchema = z.object({
  studentName: z.string().trim().min(1).max(100),
  mentorName: z.string().trim().max(100).optional(),
  collegeName: z.string().trim().max(150).optional(),
  dateOfMentoring: z.string().trim().max(40).optional().nullable(),
  nextMentoringDate: z.string().trim().max(40).optional().nullable(),
  attendanceStatus: z.enum(["PRESENT", "ABSENT"]).optional().nullable(),
  stressLevel: z.enum(["LOW", "MEDIUM", "HIGH"]).optional().nullable(),
  agenda: z.string().trim().max(500).optional().nullable(),
  issuesDiscussed: z.string().trim().max(4000).optional().nullable(),
  description: z.string().trim().max(4000).optional().nullable(),
  absentRemarks: z.string().trim().max(4000).optional().nullable(),
  language: z.enum(["English", "Hindi", "Gujarati"]).default("English"),
});

function formatReadableDate(raw: string | null | undefined): string {
  if (!raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function buildFallbackMessage(input: z.infer<typeof ParentDraftSchema>): string {
  const dateStr = formatReadableDate(input.dateOfMentoring);
  const nextStr = formatReadableDate(input.nextMentoringDate);
  const signOff = input.mentorName
    ? `${input.mentorName}${input.collegeName ? ` (${input.collegeName})` : ""}`
    : input.collegeName || "Mentora Mentoring Team";

  if (input.attendanceStatus === "ABSENT") {
    return [
      `Namaste, this is a mentoring update regarding ${input.studentName}.`,
      `${input.studentName} was unable to attend the mentoring session${dateStr ? ` on ${dateStr}` : ""}.`,
      input.absentRemarks ? `Note: ${input.absentRemarks}` : "",
      nextStr
        ? `Our next check-in is scheduled for ${nextStr}. Please encourage them to connect with us.`
        : "Please encourage them to connect with their mentor to reschedule.",
      `Warm regards, ${signOff}`,
    ]
      .filter(Boolean)
      .join(" ");
  }

  return [
    `Namaste, here is a brief mentoring update for ${input.studentName}${dateStr ? ` (${dateStr})` : ""}.`,
    input.description || input.issuesDiscussed || "We reviewed academic progress and upcoming goals.",
    input.stressLevel === "HIGH"
      ? "They have been feeling a bit stressed lately, so your encouragement and support at home will be very helpful."
      : "",
    nextStr ? `Next mentoring session: ${nextStr}.` : "",
    `Warm regards, ${signOff}`,
  ]
    .filter(Boolean)
    .join(" ");
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return Response.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (user.Role !== "MENTOR") {
      return Response.json(
        { success: false, message: "Forbidden: Mentor access required" },
        { status: 403 }
      );
    }

    const waCheck = await checkFeatureAccess(
      user.CollegeID,
      "aiWhatsappUpdates",
      "AI WhatsApp Parent Updates"
    );
    if (!waCheck.allowed) {
      return Response.json(
        { success: false, message: waCheck.message },
        { status: 403 }
      );
    }

    const rl = checkRateLimit(
      `whatsapp-parent:${user.UserID}`,
      30,
      15 * 60 * 1000
    );
    if (!rl.allowed) {
      return Response.json(
        {
          success: false,
          message: "Too many message requests. Please wait a few minutes.",
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = ParentDraftSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const apiKey =
      process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json({
        success: true,
        messageText: buildFallbackMessage(data),
        fallback: true,
      });
    }

    const dateStr = formatReadableDate(data.dateOfMentoring);
    const nextStr = formatReadableDate(data.nextMentoringDate);

    const google = createGoogleGenerativeAI({ apiKey });
    const result = await generateText({
      model: google("gemini-3.5-flash-lite"),
      system: `You draft short, respectful, supportive WhatsApp updates from a college faculty mentor to a student's parent.
Rules:
- Write strictly in ${data.language} (for Hindi use Devanagari script; for Gujarati use Gujarati script; for English use clear, warm, jargon-free English).
- Keep it concise (3-5 short sentences, easy to read on WhatsApp).
- Be encouraging and partnership-oriented; never scold, blame, or alarm the parent unnecessarily.
- If StressLevel is HIGH, gently suggest emotional support and checking in at home without causing panic.
- If AttendanceStatus is ABSENT, politely inform them of the missed session and ask them to encourage the student to reschedule.
- Only use facts provided below. Do not invent grades or details.
- Output ONLY the final WhatsApp message text (no quotes, no markdown headings, no extra commentary).`,
      prompt: [
        `Student: ${data.studentName}`,
        data.mentorName ? `Mentor: ${data.mentorName}` : "",
        data.collegeName ? `College: ${data.collegeName}` : "",
        dateStr ? `Session Date: ${dateStr}` : "",
        nextStr ? `Next Mentoring Date: ${nextStr}` : "",
        data.attendanceStatus ? `Attendance: ${data.attendanceStatus}` : "",
        data.stressLevel ? `Stress Level: ${data.stressLevel}` : "",
        data.agenda ? `Agenda: ${data.agenda}` : "",
        data.issuesDiscussed ? `Topics Discussed: ${data.issuesDiscussed}` : "",
        data.description ? `Mentor Progress Note: ${data.description}` : "",
        data.absentRemarks ? `Absence Note: ${data.absentRemarks}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });

    const messageText = result.text.trim() || buildFallbackMessage(data);

    return Response.json({
      success: true,
      messageText,
    });
  } catch (err) {
    console.error("Failed to generate parent WhatsApp draft:", err);
    return Response.json(
      {
        success: false,
        message: "Unable to draft WhatsApp message right now.",
      },
      { status: 500 }
    );
  }
}

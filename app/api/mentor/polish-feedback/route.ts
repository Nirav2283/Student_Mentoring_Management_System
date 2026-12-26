import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import { z } from "zod";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import { checkRateLimit } from "@/app/lib/rateLimit";
import { DESCRIPTION_MAX_LENGTH, formatZodErrorMessage } from "@/app/lib/validation";

export const maxDuration = 20;

const PolishFeedbackSchema = z.object({
  field: z.enum(["Description", "AbsentRemarks"]),
  text: z
    .string()
    .trim()
    .min(3, "Please type a few words first before polishing.")
    .max(
      DESCRIPTION_MAX_LENGTH,
      `Text must not exceed ${DESCRIPTION_MAX_LENGTH} characters.`
    ),
  studentName: z.string().trim().max(100).optional(),
});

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

    const polishCheck = await checkFeatureAccess(
      user.CollegeID,
      "aiFeedbackPolish",
      "AI Feedback Polish"
    );
    if (!polishCheck.allowed) {
      return Response.json(
        { success: false, message: polishCheck.message },
        { status: 403 }
      );
    }

    const rl = checkRateLimit(
      `polish-feedback:${user.UserID}`,
      30,
      15 * 60 * 1000
    );
    if (!rl.allowed) {
      return Response.json(
        {
          success: false,
          message: "Too many polish requests. Please wait a few minutes.",
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = PolishFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const apiKey =
      process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json(
        {
          success: false,
          message:
            "AI assistant is not configured. Add GOOGLE_GENERATIVE_AI_API_KEY to .env.",
        },
        { status: 503 }
      );
    }

    const { field, text, studentName } = parsed.data;
    const google = createGoogleGenerativeAI({ apiKey });

    const systemPrompt =
      field === "AbsentRemarks"
        ? `You help college faculty mentors rewrite rough or blunt student absence remarks into clear, respectful, professional, student-visible remarks.
Rules:
- Keep the exact factual reason for absence without inventing any details.
- Remove harsh, shaming, or insulting language while staying firm and clear.
- Write 1-2 concise sentences encouraging the student to reconnect or reschedule.
- Output ONLY the rewritten remark text (no quotes, no markdown, no labels).`
        : `You help college faculty mentors rewrite rough or blunt progress feedback into firm, supportive, and actionable student-visible mentoring feedback.
Rules:
- Preserve the core concern or achievement without inventing any new facts, grades, or promises.
- Replace harsh, discouraging, or vague shorthand with constructive, respectful coaching language and a clear next step.
- Write 2-3 concise sentences.
- Output ONLY the rewritten feedback text (no quotes, no markdown, no labels).`;

    const userPrompt = studentName
      ? `Student: ${studentName}\nOriginal mentor note:\n${text}`
      : `Original mentor note:\n${text}`;

    const result = await generateText({
      model: google("gemini-3.5-flash-lite"),
      system: systemPrompt,
      prompt: userPrompt,
    });

    const polishedText = result.text.trim().slice(0, DESCRIPTION_MAX_LENGTH);
    if (!polishedText) {
      return Response.json(
        {
          success: false,
          message: "Could not polish the note. Please try again.",
        },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      polishedText,
    });
  } catch (err) {
    console.error("Failed to polish mentor feedback:", err);
    return Response.json(
      {
        success: false,
        message: "Unable to polish feedback right now. Please try again.",
      },
      { status: 500 }
    );
  }
}

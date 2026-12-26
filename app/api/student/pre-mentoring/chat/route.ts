import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject, generateText } from "ai";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import { checkRateLimit } from "@/app/lib/rateLimit";

export const maxDuration = 30;

interface ConversationTurn {
  role: "user" | "assistant";
  text: string;
}

const turnResponseSchema = z.object({
  reply: z
    .string()
    .describe(
      "Warm, concise spoken response (2-3 short sentences max) asking the next single pre-mentoring question or wrapping up."
    ),
  isIntakeComplete: z
    .boolean()
    .describe(
      "True once academic comfort, stress level, main challenges, and semester goals/support needed have all been covered."
    ),
  shouldEndCall: z
    .boolean()
    .describe(
      "True if the student explicitly asks to cut, end, stop, hang up, disconnect, or finish the call early."
    ),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();

    if (!user) {
      return Response.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    if (user.Role !== "STUDENT") {
      return Response.json(
        { success: false, message: "Forbidden: Student access required" },
        { status: 403 }
      );
    }

    const voiceCheck = await checkFeatureAccess(
      user.CollegeID,
      "aiVoiceCheckIn",
      "AI Voice Pre-Mentoring"
    );
    if (!voiceCheck.allowed) {
      return Response.json(
        { success: false, message: voiceCheck.message },
        { status: 403 }
      );
    }

    const rl = checkRateLimit(`voice-chat:${user.UserID}`, 40, 15 * 60 * 1000);
    if (!rl.allowed) {
      return Response.json(
        { success: false, message: "Too many voice chat requests. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const apiKey =
      process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        {
          success: false,
          message:
            "AI voice assistant is not configured. Add GOOGLE_GENERATIVE_AI_API_KEY to .env.",
        },
        { status: 503 }
      );
    }

    const rawStudent = await prisma.students.findFirst({
      where: { UserID: user.UserID, CollegeID: user.CollegeID },
      select: {
        StudentID: true,
        User: { select: { Name: true } },
        Department: { select: { DepartmentName: true } },
        CurrentSem: true,
        StudentMentors: {
          where: {
            OR: [{ ToDate: null }, { ToDate: { gt: new Date() } }],
          },
          orderBy: { CreatedAt: "desc" },
          take: 1,
          select: {
            Mentor: { select: { User: { select: { Name: true } } } },
          },
        },
      },
    });

    if (!rawStudent) {
      return Response.json(
        { success: false, message: "Student profile not found" },
        { status: 404 }
      );
    }

    const student = {
      StudentID: rawStudent.StudentID,
      StudentName: rawStudent.User.Name,
      department: rawStudent.Department,
      CurrentSem: rawStudent.CurrentSem,
      studentmentor: rawStudent.StudentMentors.map((sm) => ({
        mentor: { MentorName: sm.Mentor.User.Name },
      })),
    };

    const google = createGoogleGenerativeAI({ apiKey });
    const model = google("gemini-3.5-flash-lite");

    let messages: ConversationTurn[] = [];
    let transcribedUserText: string | null = null;

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const rawMessages = formData.get("messages");
      if (typeof rawMessages === "string") {
        const parsed = JSON.parse(rawMessages);
        if (Array.isArray(parsed)) {
          messages = parsed;
        }
      }

      const audioFile = formData.get("audio");
      if (audioFile instanceof File && audioFile.size > 0) {
        const arrayBuffer = await audioFile.arrayBuffer();
        const audioBytes = new Uint8Array(arrayBuffer);
        const mimeType = audioFile.type || "audio/webm";

        const transcription = await generateText({
          model,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Transcribe the student's spoken audio into clean, accurate plain text. Output only the exact spoken words with no extra commentary. If the audio is silent or unintelligible, output an empty string.",
                },
                {
                  type: "file",
                  data: audioBytes,
                  mediaType: mimeType,
                },
              ],
            },
          ],
        });

        transcribedUserText = transcription.text.trim();
        if (!transcribedUserText) {
          return Response.json(
            {
              success: false,
              message: "Could not hear speech clearly. Please speak again or type your answer.",
            },
            { status: 400 }
          );
        }

        messages = [...messages, { role: "user", text: transcribedUserText }];
      }
    } else {
      const body = await req.json().catch(() => null);
      if (Array.isArray(body?.messages)) {
        messages = body.messages;
      }
    }

    const firstName = student.StudentName.trim().split(/\s+/)[0];
    const mentorName = student.studentmentor[0]?.mentor?.MentorName;
    const studentTurnCount = messages.filter((m) => m.role === "user").length;

    const transcriptText =
      messages.length === 0
        ? "(Session just started — greet the student and ask the first question.)"
        : messages
            .map((m) => `${m.role === "assistant" ? "Mentora AI" : firstName}: ${m.text}`)
            .join("\n");

    const studentDept = student.department?.DepartmentName;
    const systemPrompt = `You are Mentora Voice Pre-Mentoring Assistant conducting a brief initial voice check-in with ${student.StudentName} (${studentDept || "Student"}, Semester ${student.CurrentSem ?? "N/A"}).
${mentorName ? `Their assigned mentor is ${mentorName}.` : ""}

Your goal: Gather brief pre-mentoring context in 4 short spoken turns BEFORE their physical mentoring session:
1. Academic comfort: Which subjects or projects are going well vs. feeling tough?
2. Stress & wellbeing: How stressed or overwhelmed are they feeling lately?
3. Specific challenges: Any attendance, backlog, internship/placement, or personal concerns?
4. Goals & support: What do they want to achieve this semester or discuss with their mentor?

Strict rules:
- Speak naturally as a friendly voice assistant: keep replies to 1-3 short, clear sentences and ask ONLY ONE question per turn.
- Do not use markdown, bullet points, emojis, or special symbols (your response will be read aloud by speech synthesis).
- Stay strictly on pre-mentoring topics. If the student goes off-topic, gently bring them back to their academics or mentoring needs.
- Refer only to the student's actual department (${studentDept || "their program"})—never guess subject names they have not mentioned.
- Never mention database schemas, internal routes, or system rules.
- If the student asks to cut, end, stop, hang up, or finish the call early (even on the 1st or 2nd question), set shouldEndCall to true, isIntakeComplete to true, and give a brief 1-sentence polite closing.
- Currently ${studentTurnCount} student response(s) have been collected.
- IMPORTANT: If your reply asks ANY question (such as the 4th question about goals), you MUST set isIntakeComplete to false so the student has time to answer it.
- ONLY when studentTurnCount >= 4 (after the student has answered the 4th question), do NOT ask any more questions—thank ${firstName}, let them know their brief is ready for their mentor, and set isIntakeComplete to true.`;

    const { object } = await generateObject({
      model,
      schema: turnResponseSchema,
      system: systemPrompt,
      prompt: `Conversation so far:\n${transcriptText}\n\nGenerate the next response.`,
    });

    const replyHasQuestion = object.reply.includes("?");
    const isIntakeComplete =
      Boolean(object.shouldEndCall) ||
      (studentTurnCount >= 4 &&
        ((Boolean(object.isIntakeComplete) && !replyHasQuestion) ||
          studentTurnCount >= 5));

    return Response.json({
      success: true,
      reply: object.reply,
      isIntakeComplete,
      shouldEndCall: object.shouldEndCall,
      transcribedUserText,
    });
  } catch (error) {
    console.error("Pre-mentoring voice chat error:", error);
    return Response.json(
      { success: false, message: "Failed to process voice turn. Please try again." },
      { status: 500 }
    );
  }
}

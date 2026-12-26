import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess } from "@/app/lib/planEntitlements";
import {
  LearnerTypeCodeById,
  LearnerTypeIds,
  SchemaCodes,
  StressLevelCodeById,
  StressLevelIds,
  generateUniqueSID,
} from "@/app/lib/schemaCodes";

function formatIntakeResponse(row: {
  IntakeSID: string;
  Transcript: unknown;
  MentoringMeetingAgenda: string | null;
  IssuesDiscussed: string | null;
  StudentSummary: string | null;
  StressLevelID: number | null;
  LearnerTypeID: number | null;
  CreatedAt: Date;
}) {
  return {
    IntakeSID: row.IntakeSID,
    Transcript: row.Transcript,
    MentoringMeetingAgenda: row.MentoringMeetingAgenda,
    IssuesDiscussed: row.IssuesDiscussed,
    StudentSummary: row.StudentSummary,
    StressLevel:
      row.StressLevelID != null
        ? StressLevelCodeById[row.StressLevelID] ?? null
        : null,
    LearnerType:
      row.LearnerTypeID != null
        ? LearnerTypeCodeById[row.LearnerTypeID] ?? null
        : null,
    CreatedAt: row.CreatedAt,
  };
}

export const maxDuration = 30;

interface ConversationTurn {
  role: "user" | "assistant";
  text: string;
}

const extractionSchema = z.object({
  MentoringMeetingAgenda: z
    .string()
    .describe(
      "A concise 1-sentence agenda for the physical mentor's upcoming session based on what the student shared."
    ),
  IssuesDiscussed: z
    .string()
    .describe(
      "Clear summary of academic progress, difficulties, stress triggers, and goals shared by the student during the voice check-in."
    ),
  StudentSummary: z
    .string()
    .describe(
      "Brief 2-3 sentence third-person overview for the mentor highlighting key takeaways and recommended talking points."
    ),
  StressLevel: z
    .enum(["LOW", "MEDIUM", "HIGH"])
    .describe("Inferred student stress level based on their voice responses."),
  LearnerType: z
    .enum(["FAST", "AVERAGE", "ADVANCED"])
    .describe(
      "Inferred learner pace/profile from their academic comfort (use AVERAGE if unclear)."
    ),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user || user.Role !== "STUDENT") {
      return Response.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const voiceCheck = await checkFeatureAccess(
      user.CollegeID,
      "aiVoiceCheckIn",
      "AI Voice Pre-Mentoring"
    );
    if (!voiceCheck.allowed) {
      return Response.json({ success: false, message: voiceCheck.message }, { status: 403 });
    }

    const student = await prisma.students.findFirst({
      where: { UserID: user.UserID, CollegeID: user.CollegeID },
      select: { StudentID: true },
    });

    if (!student) {
      return Response.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    const rawPendingIntake = await prisma.preMentoringIntakes.findFirst({
      where: {
        StudentID: student.StudentID,
        CollegeID: user.CollegeID,
        ConsumedSessionID: null,
      },
      orderBy: { CreatedAt: "desc" },
      select: {
        IntakeSID: true,
        Transcript: true,
        MentoringMeetingAgenda: true,
        IssuesDiscussed: true,
        StudentSummary: true,
        StressLevelID: true,
        LearnerTypeID: true,
        CreatedAt: true,
      },
    });

    const pendingIntake = rawPendingIntake
      ? formatIntakeResponse(rawPendingIntake)
      : null;

    return Response.json({ success: true, pendingIntake });
  } catch (error) {
    console.error("Error checking pre-mentoring status:", error);
    return Response.json(
      { success: false, message: "Failed to check pre-mentoring status." },
      { status: 500 }
    );
  }
}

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

    const apiKey =
      process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        {
          success: false,
          message: "GOOGLE_GENERATIVE_AI_API_KEY is not configured in .env.",
        },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => null);
    const messages = Array.isArray(body?.messages)
      ? (body.messages as ConversationTurn[])
      : [];

    const studentTurns = messages.filter(
      (m) => m.role === "user" && typeof m.text === "string" && m.text.trim().length > 0
    );

    if (studentTurns.length === 0) {
      return Response.json(
        {
          success: false,
          message: "Please answer at least one question before saving your pre-mentoring brief.",
        },
        { status: 400 }
      );
    }

    const student = await prisma.students.findFirst({
      where: { UserID: user.UserID, CollegeID: user.CollegeID },
      select: {
        StudentID: true,
        CollegeID: true,
        User: { select: { Name: true } },
        Department: { select: { DepartmentName: true } },
        CurrentSem: true,
        StudentMentors: {
          where: {
            OR: [{ ToDate: null }, { ToDate: { gt: new Date() } }],
          },
          orderBy: { CreatedAt: "desc" },
          take: 1,
          select: { StudentMentorID: true },
        },
      },
    });

    if (!student) {
      return Response.json(
        { success: false, message: "Student profile not found" },
        { status: 404 }
      );
    }

    const studentName = student.User.Name;
    const transcriptJson = messages
      .filter((m) => typeof m.text === "string" && m.text.trim().length > 0)
      .map((m) => ({
        role: m.role,
        speaker: m.role === "assistant" ? "Mentora AI" : studentName,
        text: m.text.trim(),
      }));

    const transcriptText = transcriptJson
      .map((t) => `${t.speaker}: ${t.text}`)
      .join("\n");

    const google = createGoogleGenerativeAI({ apiKey });
    const { object } = await generateObject({
      model: google("gemini-3.5-flash-lite"),
      schema: extractionSchema,
      prompt: `Extract structured pre-mentoring details from this student voice check-in transcript.
Student: ${studentName} (${student.Department?.DepartmentName || "N/A"}, Semester ${student.CurrentSem ?? "N/A"})

Transcript:
${transcriptText}

Only extract facts stated by the student (do not invent details). If the student ended the call early on the 1st or 2nd question, summarize whatever information was collected so far and clearly note that the call ended early (use StressLevel "MEDIUM" and LearnerType "AVERAGE" if not mentioned). Keep fields concise and ready for a mentor to review before their physical session.`,
    });

    const activeAssignmentId = student.StudentMentors[0]?.StudentMentorID ?? null;

    const createdIntake = await prisma.preMentoringIntakes.create({
      data: {
        IntakeSID: generateUniqueSID(SchemaCodes.PreMentoringIntake),
        StudentID: student.StudentID,
        CollegeID: user.CollegeID,
        StudentMentorID: activeAssignmentId,
        Transcript: transcriptJson,
        MentoringMeetingAgenda: object.MentoringMeetingAgenda,
        IssuesDiscussed: object.IssuesDiscussed,
        StudentSummary: object.StudentSummary,
        StressLevelID: StressLevelIds[object.StressLevel],
        LearnerTypeID: LearnerTypeIds[object.LearnerType],
      },
      select: {
        IntakeSID: true,
        Transcript: true,
        MentoringMeetingAgenda: true,
        IssuesDiscussed: true,
        StudentSummary: true,
        StressLevelID: true,
        LearnerTypeID: true,
        CreatedAt: true,
      },
    });

    return Response.json({
      success: true,
      intake: formatIntakeResponse(createdIntake),
    });
  } catch (error) {
    console.error("Error completing pre-mentoring intake:", error);
    return Response.json(
      { success: false, message: "Failed to extract and save pre-mentoring details." },
      { status: 500 }
    );
  }
}

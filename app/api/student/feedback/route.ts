import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { StudentFeedbackSchema, formatZodErrorMessage } from "@/app/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (user.Role !== "STUDENT") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = StudentFeedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { sessionId: parsedSessionId, rating, comments } = parsed.data;

    const session = await prisma.studentmentoring.findUnique({
      where: { StudentMentoringID: parsedSessionId },
      include: {
        studentmentor: {
          include: {
            student: { select: { UserID: true } },
            mentor: { select: { MentorID: true, Feedback: true } },
          },
        },
      },
    });

    if (!session || session.studentmentor.student.UserID !== user.UserID) {
      return NextResponse.json({ message: "Session not found" }, { status: 404 });
    }

    const mentorId = session.studentmentor.MentorID;
    const currentMentorFeedback = session.studentmentor.mentor.Feedback;

    let newAverageFeedback = Math.round(rating);
    if (currentMentorFeedback !== null && currentMentorFeedback !== undefined) {
      newAverageFeedback = Math.round((currentMentorFeedback + rating) / 2);
    }

    await prisma.$transaction([
      prisma.studentmentoring.update({
        where: { StudentMentoringID: parsedSessionId },
        data: {
          StudentsOpinion: comments,
        },
      }),
      prisma.mentor.update({
        where: { MentorID: mentorId },
        data: { Feedback: newAverageFeedback },
      }),
    ]);

    return NextResponse.json(
      { message: "Feedback submitted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error submitting feedback:", error);
    return NextResponse.json(
      { message: "An error occurred while submitting feedback" },
      { status: 500 }
    );
  }
}

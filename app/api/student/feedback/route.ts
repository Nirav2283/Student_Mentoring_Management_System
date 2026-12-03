import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (user.Role !== "STUDENT") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const { sessionId, rating, comments } = await req.json();
    const parsedSessionId = Number(sessionId);

    if (
      !Number.isInteger(parsedSessionId) ||
      parsedSessionId <= 0 ||
      typeof rating !== "number" ||
      rating < 1 ||
      rating > 5
    ) {
      return NextResponse.json(
        { message: "Valid sessionId and rating (1-5) are required" },
        { status: 400 }
      );
    }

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
          StudentsOpinion: typeof comments === "string" && comments.trim() ? comments.trim() : null,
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

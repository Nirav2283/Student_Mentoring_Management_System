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

    const session = await prisma.studentmentoring.findFirst({
      where: {
        StudentMentoringID: parsedSessionId,
        studentmentor: {
          CollegeID: user.CollegeID,
          student: { UserID: user.UserID, CollegeID: user.CollegeID },
        },
      },
      include: {
        studentmentor: {
          include: {
            student: { select: { UserID: true } },
            mentor: { select: { MentorID: true } },
          },
        },
      },
    });

    if (!session) {
      return NextResponse.json({ message: "Session not found" }, { status: 404 });
    }

    const mentorId = session.studentmentor.MentorID;

    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "MentorID" FROM "mentor" WHERE "MentorID" = ${mentorId} AND "CollegeID" = ${user.CollegeID} FOR UPDATE`;

      const claimed = await tx.studentmentoring.updateMany({
        where: {
          StudentMentoringID: parsedSessionId,
          StudentsOpinion: null,
        },
        data: {
          StudentsOpinion: comments,
        },
      });

      if (claimed.count !== 1) {
        return { alreadySubmitted: true as const };
      }

      const currentMentor = await tx.mentor.findFirst({
        where: { MentorID: mentorId, CollegeID: user.CollegeID },
        select: { Feedback: true },
      });

      const currentMentorFeedback = currentMentor?.Feedback;
      const newAverageFeedback =
        currentMentorFeedback !== null && currentMentorFeedback !== undefined
          ? Math.round((currentMentorFeedback + rating) / 2)
          : Math.round(rating);

      await tx.mentor.updateMany({
        where: { MentorID: mentorId, CollegeID: user.CollegeID },
        data: { Feedback: newAverageFeedback },
      });

      return { alreadySubmitted: false as const };
    });

    if (txResult.alreadySubmitted) {
      return NextResponse.json(
        { message: "Feedback has already been submitted for this session" },
        { status: 409 }
      );
    }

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

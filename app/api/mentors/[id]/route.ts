import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { MentorFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { getSafePrismaConflict } from "@/app/lib/prismaError";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: No session token" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Admin access required" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const mentorId = Number(id);
    if (!Number.isInteger(mentorId) || mentorId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid mentor ID" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = MentorFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const {
      MentorName,
      MobileNo,
      EmailAddress,
      DepartmentID,
      Description,
      Education,
    } = parsed.data;

    const validDepartment = await prisma.department.findFirst({
      where: { DepartmentID, CollegeID: sessionUser.CollegeID },
      select: { DepartmentID: true },
    });
    if (!validDepartment) {
      return NextResponse.json(
        { success: false, message: "Selected department is invalid." },
        { status: 400 }
      );
    }

    const mentor = await prisma.mentor.findFirst({
      where: { MentorID: mentorId, CollegeID: sessionUser.CollegeID },
    });

    if (!mentor) {
      return NextResponse.json(
        { success: false, message: "Mentor not found" },
        { status: 404 }
      );
    }

    const updatedMentor = await prisma.$transaction(async (tx) => {
      await tx.users.update({
        where: { UserID: mentor.UserID },
        data: {
          Name: MentorName,
          Email: EmailAddress,
        },
      });

      return tx.mentor.update({
        where: { MentorID: mentorId },
        data: {
          MentorName,
          EmailAddress,
          DepartmentID,
          Education,
          MobileNo,
          Description: Description ?? null,
        },
      });
    });

    revalidatePath("/admin/mentors");
    revalidatePath(`/admin/mentors/${mentorId}`);
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Mentor updated successfully",
      mentor: updatedMentor,
    });
  } catch (err: unknown) {
    console.error("Failed to update mentor:", err);
    const conflict = getSafePrismaConflict(err);
    if (conflict) {
      return NextResponse.json(
        { success: false, message: conflict.message, field: conflict.field },
        { status: conflict.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to update mentor. Please try again." },
      { status: 500 }
    );
  }
}

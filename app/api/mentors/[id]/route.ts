import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { MentorFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { getSafePrismaConflict } from "@/app/lib/prismaError";
import { SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";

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

    const { id: rawSid } = await params;
    const mentorSid = rawSid?.trim();
    if (!isValidSID(mentorSid, SchemaCodes.Mentor)) {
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
      DepartmentSID,
      Description,
      Education,
    } = parsed.data;

    const validDepartment = await prisma.departments.findFirst({
      where: { DepartmentSID, CollegeID: sessionUser.CollegeID },
      select: { DepartmentID: true },
    });
    if (!validDepartment) {
      return NextResponse.json(
        { success: false, message: "Selected department is invalid." },
        { status: 400 }
      );
    }

    const mentor = await prisma.mentors.findFirst({
      where: { MentorSID: mentorSid, CollegeID: sessionUser.CollegeID },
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
          Email: EmailAddress.trim().toLowerCase(),
          MobileNo,
        },
      });

      return tx.mentors.update({
        where: { MentorID: mentor.MentorID },
        data: {
          DepartmentID: validDepartment.DepartmentID,
          Education,
          Description: Description ?? null,
        },
        select: {
          MentorSID: true,
        },
      });
    });

    revalidatePath("/admin/mentors");
    revalidatePath(`/admin/mentors/${mentorSid}`);
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Mentor updated successfully",
      mentor: updatedMentor,
    });
  } catch (err) {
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

import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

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
    const studentId = Number(id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid student ID" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      StudentName,
      EnrollmentNo,
      EmailAddress,
      Description,
      CurrentSem,
      MobileNo,
      Department,
    } = body;

    const student = await prisma.student.findFirst({
      where: { StudentID: studentId, CollegeID: sessionUser.CollegeID },
    });

    if (!student) {
      return NextResponse.json(
        { success: false, message: "Student not found" },
        { status: 404 }
      );
    }

    const updatedStudent = await prisma.$transaction(async (tx) => {
      await tx.users.update({
        where: { UserID: student.UserID },
        data: {
          Name: StudentName,
          Email: EmailAddress,
        },
      });

      return tx.student.update({
        where: { StudentID: studentId },
        data: {
          StudentName,
          EnrollmentNo,
          EmailAddress,
          Department,
          CurrentSem: Number(CurrentSem),
          MobileNo,
          Description,
        },
      });
    });

    revalidatePath("/admin/students");
    revalidatePath(`/admin/students/${studentId}`);
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Student updated successfully",
      student: updatedStudent,
    });
  } catch (err: unknown) {
    console.error("Failed to update student:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { success: false, message: "Failed to update student: " + message },
      { status: 500 }
    );
  }
}

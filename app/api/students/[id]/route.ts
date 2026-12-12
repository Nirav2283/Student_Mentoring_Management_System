import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { StudentFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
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
    const studentId = Number(id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid student ID" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = StudentFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const {
      StudentName,
      EnrollmentNo,
      EmailAddress,
      Description,
      CurrentSem,
      MobileNo,
      ParentMobileNo,
      DepartmentID,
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
      await tx.users.updateMany({
        where: { UserID: student.UserID, CollegeID: sessionUser.CollegeID },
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
          DepartmentID,
          CurrentSem,
          MobileNo,
          ParentMobileNo: ParentMobileNo ?? null,
          Description: Description ?? null,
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
    const conflict = getSafePrismaConflict(err);
    if (conflict) {
      return NextResponse.json(
        { success: false, message: conflict.message, field: conflict.field },
        { status: conflict.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to update student. Please try again." },
      { status: 500 }
    );
  }
}

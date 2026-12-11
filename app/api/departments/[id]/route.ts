import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { DepartmentFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { getSafePrismaConflict } from "@/app/lib/prismaError";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Admin access required" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const departmentId = Number(id);
    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid department ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.department.findFirst({
      where: { DepartmentID: departmentId, CollegeID: sessionUser.CollegeID },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Department not found" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const parsed = DepartmentFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { DepartmentName, DepartmentCode, Description, IsActive } = parsed.data;

    const department = await prisma.department.update({
      where: { DepartmentID: departmentId },
      data: {
        DepartmentName,
        DepartmentCode: DepartmentCode ?? null,
        Description: Description ?? null,
        IsActive: IsActive ?? existing.IsActive,
      },
      include: {
        _count: {
          select: {
            student: true,
            mentor: true,
          },
        },
      },
    });

    revalidatePath("/admin/departments");
    revalidatePath("/admin/students");
    revalidatePath("/admin/mentors");
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Department updated successfully",
      department,
    });
  } catch (err) {
    console.error("Failed to update department:", err);
    const conflict = getSafePrismaConflict(err);
    if (conflict) {
      return NextResponse.json(
        { success: false, message: conflict.message, field: conflict.field },
        { status: conflict.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to update department. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Admin access required" },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const departmentId = Number(id);
    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid department ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.department.findFirst({
      where: { DepartmentID: departmentId, CollegeID: sessionUser.CollegeID },
      include: {
        _count: {
          select: { student: true, mentor: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Department not found" },
        { status: 404 }
      );
    }

    const totalLinked = existing._count.student + existing._count.mentor;
    if (totalLinked > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot delete "${existing.DepartmentName}" because ${existing._count.student} student(s) and ${existing._count.mentor} mentor(s) are assigned to it. Reassign them or mark the department inactive instead.`,
        },
        { status: 409 }
      );
    }

    await prisma.department.deleteMany({
      where: { DepartmentID: departmentId, CollegeID: sessionUser.CollegeID },
    });

    revalidatePath("/admin/departments");
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Department deleted successfully",
    });
  } catch (err) {
    console.error("Failed to delete department:", err);
    return NextResponse.json(
      { success: false, message: "Failed to delete department. Please try again." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { DepartmentFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { getSafePrismaConflict } from "@/app/lib/prismaError";
import { ActivityStatusIds, SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";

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

    const { id: rawSid } = await context.params;
    const departmentSid = rawSid?.trim();
    if (!isValidSID(departmentSid, SchemaCodes.Department)) {
      return NextResponse.json(
        { success: false, message: "Invalid department ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.departments.findFirst({
      where: { DepartmentSID: departmentSid, CollegeID: sessionUser.CollegeID },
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

    const { InstituteSID, DepartmentName, DepartmentCode, Description, IsActive } = parsed.data;

    let instituteId: number | null = null;
    if (InstituteSID) {
      const institute = await prisma.institutes.findFirst({
        where: { InstituteSID, CollegeID: sessionUser.CollegeID },
        select: { InstituteID: true },
      });
      if (!institute) {
        return NextResponse.json(
          { success: false, message: "Selected institute / programme not found" },
          { status: 400 }
        );
      }
      instituteId = institute.InstituteID;
    }

    const updated = await prisma.departments.update({
      where: { DepartmentID: existing.DepartmentID },
      data: {
        InstituteID: instituteId,
        DepartmentName,
        DepartmentCode: DepartmentCode ?? null,
        Description: Description ?? null,
        ActivityStatusID:
          IsActive === undefined
            ? existing.ActivityStatusID
            : IsActive
              ? ActivityStatusIds.ACTIVE
              : ActivityStatusIds.INACTIVE,
      },
      select: {
        DepartmentSID: true,
        DepartmentName: true,
        DepartmentCode: true,
        Description: true,
        ActivityStatusID: true,
        Institute: {
          select: {
            InstituteSID: true,
            InstituteName: true,
            InstituteCode: true,
            DegreeName: true,
          },
        },
        _count: {
          select: {
            Students: true,
            Mentors: true,
          },
        },
      },
    });

    const department = {
      DepartmentSID: updated.DepartmentSID,
      DepartmentName: updated.DepartmentName,
      DepartmentCode: updated.DepartmentCode,
      Description: updated.Description,
      IsActive: updated.ActivityStatusID === ActivityStatusIds.ACTIVE,
      Institute: updated.Institute
        ? {
            InstituteSID: updated.Institute.InstituteSID,
            InstituteName: updated.Institute.InstituteName,
            InstituteCode: updated.Institute.InstituteCode,
            DegreeName: updated.Institute.DegreeName,
          }
        : null,
      _count: {
        student: updated._count.Students,
        mentor: updated._count.Mentors,
      },
    };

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

    const { id: rawSid } = await context.params;
    const departmentSid = rawSid?.trim();
    if (!isValidSID(departmentSid, SchemaCodes.Department)) {
      return NextResponse.json(
        { success: false, message: "Invalid department ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.departments.findFirst({
      where: { DepartmentSID: departmentSid, CollegeID: sessionUser.CollegeID },
      include: {
        _count: {
          select: { Students: true, Mentors: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Department not found" },
        { status: 404 }
      );
    }

    const totalLinked = existing._count.Students + existing._count.Mentors;
    if (totalLinked > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot delete "${existing.DepartmentName}" because ${existing._count.Students} student(s) and ${existing._count.Mentors} mentor(s) are assigned to it. Reassign them or mark the department inactive instead.`,
        },
        { status: 409 }
      );
    }

    await prisma.departments.deleteMany({
      where: { DepartmentSID: departmentSid, CollegeID: sessionUser.CollegeID },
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

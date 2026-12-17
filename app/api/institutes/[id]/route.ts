import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { InstituteFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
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
    const instituteSid = rawSid?.trim();
    if (!isValidSID(instituteSid, SchemaCodes.Institute)) {
      return NextResponse.json(
        { success: false, message: "Invalid institute ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.institutes.findFirst({
      where: { InstituteSID: instituteSid, CollegeID: sessionUser.CollegeID },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Institute / programme not found" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const parsed = InstituteFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { InstituteName, InstituteCode, DegreeName, Description, IsActive } = parsed.data;

    const updated = await prisma.institutes.update({
      where: { InstituteID: existing.InstituteID },
      data: {
        InstituteName,
        InstituteCode: InstituteCode.toUpperCase(),
        DegreeName: DegreeName ?? null,
        Description: Description ?? null,
        ActivityStatusID:
          IsActive === undefined
            ? existing.ActivityStatusID
            : IsActive
              ? ActivityStatusIds.ACTIVE
              : ActivityStatusIds.INACTIVE,
      },
      select: {
        InstituteSID: true,
        InstituteName: true,
        InstituteCode: true,
        DegreeName: true,
        Description: true,
        ActivityStatusID: true,
        _count: {
          select: {
            Departments: true,
          },
        },
      },
    });

    const institute = {
      InstituteSID: updated.InstituteSID,
      InstituteName: updated.InstituteName,
      InstituteCode: updated.InstituteCode,
      DegreeName: updated.DegreeName,
      Description: updated.Description,
      IsActive: updated.ActivityStatusID === ActivityStatusIds.ACTIVE,
      departmentCount: updated._count.Departments,
    };

    revalidatePath("/admin/institutes");
    revalidatePath("/admin/departments");

    return NextResponse.json({
      success: true,
      message: "Institute / programme updated successfully",
      institute,
    });
  } catch (err) {
    console.error("Failed to update institute:", err);
    const conflict = getSafePrismaConflict(err);
    if (conflict) {
      return NextResponse.json(
        { success: false, message: conflict.message, field: conflict.field },
        { status: conflict.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to update institute / programme. Please try again." },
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
    const instituteSid = rawSid?.trim();
    if (!isValidSID(instituteSid, SchemaCodes.Institute)) {
      return NextResponse.json(
        { success: false, message: "Invalid institute ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.institutes.findFirst({
      where: { InstituteSID: instituteSid, CollegeID: sessionUser.CollegeID },
      include: {
        _count: {
          select: {
            Departments: true,
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Institute / programme not found" },
        { status: 404 }
      );
    }

    if (existing._count.Departments > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot delete ${existing.InstituteCode} because it still has ${existing._count.Departments} department(s). Reassign or delete them first.`,
        },
        { status: 400 }
      );
    }

    await prisma.institutes.delete({
      where: { InstituteID: existing.InstituteID },
    });

    revalidatePath("/admin/institutes");
    revalidatePath("/admin/departments");

    return NextResponse.json({
      success: true,
      message: "Institute / programme deleted successfully",
    });
  } catch (err) {
    console.error("Failed to delete institute:", err);
    return NextResponse.json(
      { success: false, message: "Failed to delete institute / programme. Please try again." },
      { status: 500 }
    );
  }
}

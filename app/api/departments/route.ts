import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkResourceLimit } from "@/app/lib/planEntitlements";
import { DepartmentFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { getSafePrismaConflict } from "@/app/lib/prismaError";
import { ActivityStatusIds, SchemaCodes, generateUniqueSID } from "@/app/lib/schemaCodes";

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.CollegeID === null) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get("activeOnly") === "true";

    const rows = await prisma.departments.findMany({
      where: {
        CollegeID: sessionUser.CollegeID,
        ...(activeOnly ? { ActivityStatusID: ActivityStatusIds.ACTIVE } : {}),
      },
      orderBy: [{ DepartmentName: "asc" }],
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

    const departments = rows.map((d) => ({
      DepartmentSID: d.DepartmentSID,
      DepartmentName: d.DepartmentName,
      DepartmentCode: d.DepartmentCode,
      Description: d.Description,
      IsActive: d.ActivityStatusID === ActivityStatusIds.ACTIVE,
      Institute: d.Institute
        ? {
            InstituteSID: d.Institute.InstituteSID,
            InstituteName: d.Institute.InstituteName,
            InstituteCode: d.Institute.InstituteCode,
            DegreeName: d.Institute.DegreeName,
          }
        : null,
      _count: {
        student: d._count.Students,
        mentor: d._count.Mentors,
      },
    }));

    return NextResponse.json({ success: true, departments });
  } catch (err) {
    console.error("Failed to fetch departments:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load departments. Please try again." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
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

    const body = await req.json();
    const parsed = DepartmentFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { InstituteSID, DepartmentName, DepartmentCode, Description, IsActive } = parsed.data;

    const limitCheck = await checkResourceLimit(sessionUser.CollegeID, "departments", 1);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          limitExceeded: true,
          message: limitCheck.message,
        },
        { status: 403 }
      );
    }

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

    const created = await prisma.departments.create({
      data: {
        DepartmentSID: generateUniqueSID(SchemaCodes.Department),
        CollegeID: sessionUser.CollegeID,
        InstituteID: instituteId,
        DepartmentName,
        DepartmentCode: DepartmentCode ?? null,
        Description: Description ?? null,
        ActivityStatusID:
          IsActive === false ? ActivityStatusIds.INACTIVE : ActivityStatusIds.ACTIVE,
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
      DepartmentSID: created.DepartmentSID,
      DepartmentName: created.DepartmentName,
      DepartmentCode: created.DepartmentCode,
      Description: created.Description,
      IsActive: created.ActivityStatusID === ActivityStatusIds.ACTIVE,
      Institute: created.Institute
        ? {
            InstituteSID: created.Institute.InstituteSID,
            InstituteName: created.Institute.InstituteName,
            InstituteCode: created.Institute.InstituteCode,
            DegreeName: created.Institute.DegreeName,
          }
        : null,
      _count: {
        student: created._count.Students,
        mentor: created._count.Mentors,
      },
    };

    revalidatePath("/admin/departments");
    revalidatePath("/admin/students");
    revalidatePath("/admin/mentors");
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Department created successfully",
      department,
    });
  } catch (err) {
    console.error("Failed to create department:", err);
    const conflict = getSafePrismaConflict(err);
    if (conflict) {
      return NextResponse.json(
        { success: false, message: conflict.message, field: conflict.field },
        { status: conflict.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to create department. Please try again." },
      { status: 500 }
    );
  }
}

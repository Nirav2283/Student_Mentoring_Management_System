import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkResourceLimit } from "@/app/lib/planEntitlements";
import { InstituteFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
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

    const rows = await prisma.institutes.findMany({
      where: {
        CollegeID: sessionUser.CollegeID,
        ...(activeOnly ? { ActivityStatusID: ActivityStatusIds.ACTIVE } : {}),
      },
      orderBy: [{ InstituteCode: "asc" }, { InstituteName: "asc" }],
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

    const institutes = rows.map((ins) => ({
      InstituteSID: ins.InstituteSID,
      InstituteName: ins.InstituteName,
      InstituteCode: ins.InstituteCode,
      DegreeName: ins.DegreeName,
      Description: ins.Description,
      IsActive: ins.ActivityStatusID === ActivityStatusIds.ACTIVE,
      departmentCount: ins._count.Departments,
    }));

    return NextResponse.json({ success: true, institutes });
  } catch (err) {
    console.error("Failed to fetch institutes:", err);
    return NextResponse.json(
      { success: false, message: "Failed to load institutes. Please try again." },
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
    const parsed = InstituteFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(parsed.error) },
        { status: 400 }
      );
    }

    const { InstituteName, InstituteCode, DegreeName, Description, IsActive } = parsed.data;

    const limitCheck = await checkResourceLimit(sessionUser.CollegeID, "institutes", 1);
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

    const created = await prisma.institutes.create({
      data: {
        InstituteSID: generateUniqueSID(SchemaCodes.Institute),
        CollegeID: sessionUser.CollegeID,
        InstituteName,
        InstituteCode: InstituteCode.toUpperCase(),
        DegreeName: DegreeName ?? null,
        Description: Description ?? null,
        ActivityStatusID:
          IsActive === false ? ActivityStatusIds.INACTIVE : ActivityStatusIds.ACTIVE,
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
      InstituteSID: created.InstituteSID,
      InstituteName: created.InstituteName,
      InstituteCode: created.InstituteCode,
      DegreeName: created.DegreeName,
      Description: created.Description,
      IsActive: created.ActivityStatusID === ActivityStatusIds.ACTIVE,
      departmentCount: created._count.Departments,
    };

    revalidatePath("/admin/institutes");
    revalidatePath("/admin/departments");

    return NextResponse.json(
      { success: true, message: "Institute / programme added successfully", institute },
      { status: 201 }
    );
  } catch (err) {
    console.error("Failed to create institute:", err);
    const conflict = getSafePrismaConflict(err);
    if (conflict) {
      return NextResponse.json(
        { success: false, message: conflict.message, field: conflict.field },
        { status: conflict.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to add institute / programme. Please try again." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { DepartmentFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { getSafePrismaConflict } from "@/app/lib/prismaError";

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get("activeOnly") === "true";

    const departments = await prisma.department.findMany({
      where: {
        CollegeID: sessionUser.CollegeID,
        ...(activeOnly ? { IsActive: true } : {}),
      },
      orderBy: { DepartmentName: "asc" },
      include: {
        _count: {
          select: {
            student: true,
            mentor: true,
          },
        },
      },
    });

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

    const { DepartmentName, DepartmentCode, Description, IsActive } = parsed.data;

    const department = await prisma.department.create({
      data: {
        CollegeID: sessionUser.CollegeID,
        DepartmentName,
        DepartmentCode: DepartmentCode ?? null,
        Description: Description ?? null,
        IsActive: IsActive ?? true,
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
    revalidatePath("/admin/dashboard");

    return NextResponse.json(
      {
        success: true,
        message: "Department created successfully",
        department,
      },
      { status: 201 }
    );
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

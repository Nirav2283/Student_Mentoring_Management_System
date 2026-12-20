import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { ActivityStatusIds, SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const { sid: rawSid } = await context.params;
    const collegeSid = rawSid?.trim();
    if (!isValidSID(collegeSid, SchemaCodes.College)) {
      return NextResponse.json(
        { success: false, message: "Invalid college ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.colleges.findUnique({
      where: { CollegeSID: collegeSid },
      select: { CollegeID: true, ActivityStatusID: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "College not found" },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => null);
    const nextIsActive =
      typeof body?.IsActive === "boolean"
        ? body.IsActive
        : existing.ActivityStatusID !== ActivityStatusIds.ACTIVE;

    const updated = await prisma.colleges.update({
      where: { CollegeID: existing.CollegeID },
      data: {
        ActivityStatusID: nextIsActive
          ? ActivityStatusIds.ACTIVE
          : ActivityStatusIds.INACTIVE,
      },
      select: {
        CollegeSID: true,
        CollegeName: true,
        CollegeCode: true,
        ActivityStatusID: true,
        SubscriptionStatus: true,
        _count: {
          select: {
            Students: true,
            Mentors: true,
          },
        },
      },
    });

    revalidatePath("/super-admin/colleges");
    revalidatePath("/super-admin/dashboard");

    return NextResponse.json({
      success: true,
      message: `College marked as ${nextIsActive ? "Active" : "Inactive"}`,
      college: {
        CollegeSID: updated.CollegeSID,
        CollegeName: updated.CollegeName,
        CollegeCode: updated.CollegeCode,
        IsActive: updated.ActivityStatusID === ActivityStatusIds.ACTIVE,
        SubscriptionStatus: updated.SubscriptionStatus,
        studentCount: updated._count.Students,
        mentorCount: updated._count.Mentors,
      },
    });
  } catch (err) {
    console.error("Failed to update college status:", err);
    return NextResponse.json(
      { success: false, message: "Failed to update college status. Please try again." },
      { status: 500 }
    );
  }
}

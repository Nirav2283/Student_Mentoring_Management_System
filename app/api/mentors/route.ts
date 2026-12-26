import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkResourceLimit } from "@/app/lib/planEntitlements";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { MentorFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { getSafePrismaConflict } from "@/app/lib/prismaError";
import { createInvitedUser, getAppBaseUrl } from "@/app/lib/userOnboarding";
import { sendUserInviteEmail } from "@/app/lib/loginOtpMail";
import {
  ActivityStatusIds,
  SchemaCodes,
  generateUniqueSID,
} from "@/app/lib/schemaCodes";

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

    const CollegeID = sessionUser.CollegeID;

    const limitCheck = await checkResourceLimit(CollegeID, "mentors", 1);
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

    const validDepartment = await prisma.departments.findFirst({
      where: {
        DepartmentSID,
        CollegeID,
        ActivityStatusID: ActivityStatusIds.ACTIVE,
      },
      select: { DepartmentID: true },
    });
    if (!validDepartment) {
      return NextResponse.json(
        { success: false, message: "Selected department is invalid or inactive." },
        { status: 400 }
      );
    }

    const sendInviteEmail = body?.sendInviteEmail === true;

    const created = await prisma.$transaction(async (tx) => {
      const user = await createInvitedUser(tx, {
        Name: MentorName,
        Email: EmailAddress,
        MobileNo,
        Role: "MENTOR",
        CollegeID,
      });

      const mentorRecord = await tx.mentors.create({
        data: {
          MentorSID: generateUniqueSID(SchemaCodes.Mentor),
          UserID: user.UserID,
          CollegeID,
          DepartmentID: validDepartment.DepartmentID,
          Education,
          Description: Description ?? null,
        },
        select: {
          MentorSID: true,
        },
      });

      return {
        MentorSID: mentorRecord.MentorSID,
        UserSID: user.UserSID,
      };
    });

    if (sendInviteEmail) {
      try {
        const collegeName = sessionUser.college?.CollegeName || "Your College";
        await sendUserInviteEmail(
          EmailAddress.trim().toLowerCase(),
          MentorName,
          "MENTOR",
          collegeName,
          `${getAppBaseUrl(req)}/login`
        );
      } catch (mailError) {
        console.error("Email service failed:", mailError);
      }
    }

    revalidatePath("/admin/mentors");
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Mentor created successfully",
      mentor: created,
    });
  } catch (err: unknown) {
    console.error("Failed to add mentor:", err);
    const conflict = getSafePrismaConflict(err);
    if (conflict) {
      return NextResponse.json(
        { success: false, message: conflict.message, field: conflict.field },
        { status: conflict.status }
      );
    }
    return NextResponse.json(
      {
        success: false,
        message: "Failed to add mentor. Please try again.",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: "Working" });
}

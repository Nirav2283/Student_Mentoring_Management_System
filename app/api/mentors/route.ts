import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { NextResponse } from "next/server";
import { users_Role } from "@/app/generated/prisma/client";
import { revalidatePath } from "next/cache";
import { MentorFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
import { getSafePrismaConflict } from "@/app/lib/prismaError";
import { createInvitedUser, getAppBaseUrl } from "@/app/lib/userOnboarding";
import { sendUserInviteEmail } from "@/app/lib/loginOtpMail";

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
      DepartmentID,
      Description,
      Education,
    } = parsed.data;

    const CollegeID = sessionUser.CollegeID;

    const validDepartment = await prisma.department.findFirst({
      where: { DepartmentID, CollegeID, IsActive: true },
      select: { DepartmentID: true },
    });
    if (!validDepartment) {
      return NextResponse.json(
        { success: false, message: "Selected department is invalid or inactive." },
        { status: 400 }
      );
    }

    const sendInviteEmail = body?.sendInviteEmail === true;

    const mentor = await prisma.$transaction(async (tx) => {
      const user = await createInvitedUser(tx, {
        Name: MentorName,
        Email: EmailAddress,
        Role: users_Role.MENTOR,
        CollegeID,
      });

      return tx.mentor.create({
        data: {
          UserID: user.UserID,
          CollegeID,
          MentorName,
          EmailAddress: EmailAddress.trim().toLowerCase(),
          DepartmentID,
          Education,
          MobileNo,
          Description: Description ?? null,
        },
      });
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
      mentor,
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

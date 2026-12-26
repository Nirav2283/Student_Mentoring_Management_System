import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkResourceLimit } from "@/app/lib/planEntitlements";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { StudentFormSchema, formatZodErrorMessage } from "@/app/lib/validation";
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
    const parsed = StudentFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: formatZodErrorMessage(parsed.error),
        },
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
      DepartmentSID,
    } = parsed.data;

    const CollegeID = sessionUser.CollegeID;

    const limitCheck = await checkResourceLimit(CollegeID, "students", 1);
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
        Name: StudentName,
        Email: EmailAddress,
        MobileNo,
        Role: "STUDENT",
        CollegeID,
      });

      const studentRecord = await tx.students.create({
        data: {
          StudentSID: generateUniqueSID(SchemaCodes.Student),
          UserID: user.UserID,
          CollegeID,
          EnrollmentNo,
          DepartmentID: validDepartment.DepartmentID,
          CurrentSem,
          ParentMobileNo: ParentMobileNo ?? null,
          ActivityStatusID: ActivityStatusIds.ACTIVE,
          Description: Description ?? null,
        },
        select: {
          StudentSID: true,
        },
      });

      return {
        StudentSID: studentRecord.StudentSID,
        UserSID: user.UserSID,
      };
    });

    if (sendInviteEmail) {
      try {
        const collegeName = sessionUser.college?.CollegeName || "Your College";
        await sendUserInviteEmail(
          EmailAddress.trim().toLowerCase(),
          StudentName,
          "STUDENT",
          collegeName,
          `${getAppBaseUrl(req)}/login`
        );
      } catch (mailError) {
        console.error("Email service failed:", mailError);
      }
    }

    revalidatePath("/admin/students");
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Student created successfully",
      student: created,
    });
  } catch (err) {
    console.error("Failed to add student:", err);
    const conflict = getSafePrismaConflict(err);
    if (conflict) {
      return NextResponse.json(
        { success: false, message: conflict.message, field: conflict.field },
        { status: conflict.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to add student. Please try again." },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: "Working" });
}

import { generatePassword } from "@/app/lib/generatepassword";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import { users_Role } from "@/app/generated/prisma/client";
import { sendStudentEmail } from "@/app/lib/studentmail";
import { revalidatePath } from "next/cache";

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
    const {
      StudentName,
      EnrollmentNo,
      EmailAddress,
      Description,
      CurrentSem,
      MobileNo,
      Department,
    } = body;

    if (!StudentName?.trim() || !EnrollmentNo?.trim() || !EmailAddress?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "StudentName, EnrollmentNo, and EmailAddress are required",
        },
        { status: 400 }
      );
    }

    const CollegeID = sessionUser.CollegeID;
    const password = generatePassword();
    const hashedpassword = await bcrypt.hash(password, 10);
    const parsedSem =
      CurrentSem !== undefined && CurrentSem !== null && CurrentSem !== ""
        ? Number(CurrentSem)
        : null;

    const student = await prisma.$transaction(async (tx) => {
      const user = await tx.users.create({
        data: {
          Name: StudentName.trim(),
          Email: EmailAddress.trim(),
          PasswordHash: hashedpassword,
          Role: users_Role.STUDENT,
          CollegeID,
          EmailVerified: true,
        },
      });

      return tx.student.create({
        data: {
          UserID: user.UserID,
          CollegeID,
          StudentName: StudentName.trim(),
          EnrollmentNo: EnrollmentNo.trim(),
          EmailAddress: EmailAddress.trim(),
          Department: Department?.trim() || null,
          CurrentSem: parsedSem !== null && !Number.isNaN(parsedSem) ? parsedSem : null,
          MobileNo: MobileNo?.trim() || null,
          Description: Description?.trim() || null,
        },
      });
    });

    try {
      await sendStudentEmail(StudentName.trim(), password, EmailAddress.trim());
    } catch (mailError) {
      console.error("Email service failed:", mailError);
    }

    revalidatePath("/admin/students");
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      message: "Student created successfully",
      student,
    });
  } catch (err) {
    console.error("Failed to add student:", err);
    return NextResponse.json(
      { success: false, message: "Failed to add student" },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: "Working" });
}

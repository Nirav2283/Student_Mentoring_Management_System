import { generatePassword } from "@/app/lib/generatepassword";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import { users_Role } from "@/app/generated/prisma/client";
import { revalidatePath } from "next/cache";
import { sendMentorEmail } from "@/app/lib/mentormail";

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
      MentorName,
      MobileNo,
      EmailAddress,
      Department,
      Description,
      Education,
    } = body;

    if (!MentorName?.trim() || !EmailAddress?.trim()) {
      return NextResponse.json(
        { success: false, message: "MentorName and EmailAddress are required" },
        { status: 400 }
      );
    }

    const CollegeID = sessionUser.CollegeID;
    const password = generatePassword();
    const hashedpassword = await bcrypt.hash(password, 10);

    const mentor = await prisma.$transaction(async (tx) => {
      const user = await tx.users.create({
        data: {
          Name: MentorName.trim(),
          Email: EmailAddress.trim(),
          PasswordHash: hashedpassword,
          Role: users_Role.MENTOR,
          CollegeID,
          EmailVerified: true,
        },
      });

      return tx.mentor.create({
        data: {
          UserID: user.UserID,
          CollegeID,
          MentorName: MentorName.trim(),
          EmailAddress: EmailAddress.trim(),
          Department: Department?.trim() || null,
          Education: Education?.trim() || null,
          MobileNo: MobileNo?.trim() || null,
          Description: Description?.trim() || null,
        },
      });
    });

    try {
      await sendMentorEmail(MentorName.trim(), password, EmailAddress.trim());
    } catch (mailError) {
      console.error("Email service failed:", mailError);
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
    const message = err instanceof Error ? err.message : "";
    return NextResponse.json(
      {
        success: false,
        message: "Failed to add mentor" + (message ? `: ${message}` : ""),
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: "Working" });
}

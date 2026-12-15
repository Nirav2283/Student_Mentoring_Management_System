import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { createSignedProfileImageUrl } from "@/app/lib/supabaseStorage";
import { SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  if (user.Role !== "ADMIN") {
    return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const studentSid = searchParams.get("sid")?.trim();

  if (!isValidSID(studentSid, SchemaCodes.Student)) {
    return NextResponse.json({ success: false, message: "Valid SID is required" }, { status: 400 });
  }

  try {
    const row = await prisma.students.findFirst({
      where: { StudentSID: studentSid, CollegeID: user.CollegeID },
      select: {
        StudentSID: true,
        EnrollmentNo: true,
        CurrentSem: true,
        ParentMobileNo: true,
        Description: true,
        Department: { select: { DepartmentSID: true } },
        User: {
          select: {
            UserSID: true,
            Name: true,
            Email: true,
            MobileNo: true,
            ProfileImagePath: true,
          },
        },
      },
    });

    if (!row) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    const profileImageUrl = await createSignedProfileImageUrl(row.User?.ProfileImagePath);
    const student = {
      StudentSID: row.StudentSID,
      UserSID: row.User.UserSID,
      StudentName: row.User.Name,
      EmailAddress: row.User.Email,
      MobileNo: row.User.MobileNo,
      ParentMobileNo: row.ParentMobileNo,
      EnrollmentNo: row.EnrollmentNo,
      CurrentSem: row.CurrentSem,
      Description: row.Description,
      DepartmentSID: row.Department?.DepartmentSID ?? null,
    };

    return NextResponse.json({ success: true, student, profileImageUrl });
  } catch (err) {
    console.error("Error fetching student details:", err);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}

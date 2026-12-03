import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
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
  const studentId = Number(searchParams.get("id"));

  if (!Number.isInteger(studentId) || studentId <= 0) {
    return NextResponse.json({ success: false, message: "Valid ID is required" }, { status: 400 });
  }

  try {
    const student = await prisma.student.findFirst({
      where: { StudentID: studentId, CollegeID: user.CollegeID },
    });

    if (!student) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, student });
  } catch (err) {
    console.error("Error fetching student details:", err);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}

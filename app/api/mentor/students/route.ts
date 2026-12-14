import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        const user = await getSessionUser();

        if (!user || user.Role !== "MENTOR") {
            return NextResponse.json(
                { success: false, message: "Unauthorized" },
                { status: 401 }
            );
        }

        const mentor = await prisma.mentor.findFirst({
            where: { UserID: user.UserID, CollegeID: user.CollegeID },
        });

        if (!mentor) {
            return NextResponse.json(
                { success: false, message: "Mentor record not found" },
                { status: 404 }
            );
        }

        const now = new Date();
        const assignedStudents = await prisma.studentmentor.findMany({
            where: {
                MentorID: mentor.MentorID,
                CollegeID: user.CollegeID,
                FromDate: { lte: now },
                student: { NOT: { Status: false } },
                OR: [
                    { ToDate: null },
                    { ToDate: { gt: now } }
                ]
            },
            include: {
                student: {
                    include: {
                        department: { select: { DepartmentName: true } },
                    },
                },
            },
        });

        const students = assignedStudents.map(mapping => ({
            StudentID: mapping.student.StudentID,
            StudentName: mapping.student.StudentName,
            Department: mapping.student.department?.DepartmentName || "Unassigned",
            ParentMobileNo: mapping.student.ParentMobileNo ?? null,
            StudentMentorID: mapping.StudentMentorID,
            ToDate: mapping.ToDate ? mapping.ToDate.toISOString().split("T")[0] : null,
        }));

        return NextResponse.json({ success: true, students });
    } catch (error: any) {
        console.error("Error fetching mentor students:", error);
        return NextResponse.json(
            { success: false, message: "Failed to fetch students" },
            { status: 500 }
        );
    }
}

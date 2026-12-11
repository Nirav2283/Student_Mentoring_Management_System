import React from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import MentorStudentsClient from "./MentorStudentsClient";

export default async function StudentListPage() {
  const session = await getSessionUser();
  if (!session || session.Role !== "MENTOR") redirect("/login");

  const assignedStudents = await prisma.studentmentor.findMany({
    where: {
      CollegeID: session.CollegeID,
      mentor: { UserID: session.UserID, CollegeID: session.CollegeID },
      OR: [{ ToDate: null }, { ToDate: { gt: new Date() } }],
      student: { NOT: { Status: false } },
    },
    select: {
      student: {
        select: {
          StudentID: true,
          StudentName: true,
          EnrollmentNo: true,
          Department: true,
          CurrentSem: true,
        },
      },
    },
  });

  const students = assignedStudents.map((item) => item.student);

  return <MentorStudentsClient students={students} />;
}

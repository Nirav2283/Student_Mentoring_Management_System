import React from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import MentorStudentsClient from "./MentorStudentsClient";

export default async function StudentListPage() {
  const session = await getSessionUser();
  if (!session || session.Role !== "MENTOR") redirect("/login");

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const assignedStudents = await prisma.studentmentor.findMany({
    where: {
      CollegeID: session.CollegeID,
      mentor: { UserID: session.UserID, CollegeID: session.CollegeID },
      OR: [{ ToDate: null }, { ToDate: { gt: now } }],
      student: { NOT: { Status: false } },
    },
    select: {
      FromDate: true,
      ToDate: true,
      mentor: { select: { MentorName: true } },
      student: {
        select: {
          StudentID: true,
          StudentName: true,
          EnrollmentNo: true,
          MobileNo: true,
          department: { select: { DepartmentName: true } },
          CurrentSem: true,
          users: { select: { ProfileImagePath: true } },
        },
      },
      studentmentoring: {
        orderBy: [{ DateOfMentoring: "desc" }, { CreatedAt: "desc" }],
        take: 1,
        select: {
          DateOfMentoring: true,
          NextMentoringDate: true,
          AttendanceStatus: true,
        },
      },
    },
  });

  const signedUrlMap = await createSignedProfileImageUrls(
    assignedStudents.map((item) => item.student.users?.ProfileImagePath)
  );

  const students = assignedStudents.map((item) => {
    const isUpcomingPairing = item.FromDate > todayEnd;
    const lastSession = item.studentmentoring[0];
    let mentoringStatus: "UPCOMING" | "PENDING" | "CONDUCTED" = "CONDUCTED";

    if (isUpcomingPairing) {
      mentoringStatus = "UPCOMING";
    } else if (
      !lastSession ||
      lastSession.AttendanceStatus === "ABSENT" ||
      (lastSession.NextMentoringDate && lastSession.NextMentoringDate < todayStart)
    ) {
      mentoringStatus = "PENDING";
    }

    return {
      StudentID: item.student.StudentID,
      StudentName: item.student.StudentName,
      EnrollmentNo: item.student.EnrollmentNo,
      MobileNo: item.student.MobileNo ?? null,
      Department: item.student.department?.DepartmentName ?? null,
      CurrentSem: item.student.CurrentSem,
      pairingStatus: isUpcomingPairing ? ("UPCOMING" as const) : ("ACTIVE" as const),
      fromDate: item.FromDate.toISOString(),
      toDate: item.ToDate ? item.ToDate.toISOString() : null,
      mentoringStatus,
      nextMentoringDate: lastSession?.NextMentoringDate
        ? lastSession.NextMentoringDate.toISOString()
        : null,
      profileImageUrl: item.student.users?.ProfileImagePath
        ? signedUrlMap[item.student.users.ProfileImagePath] ?? null
        : null,
    };
  });

  const mentorName =
    assignedStudents[0]?.mentor?.MentorName || session.Name || "Your Mentor";

  return <MentorStudentsClient students={students} mentorName={mentorName} />;
}

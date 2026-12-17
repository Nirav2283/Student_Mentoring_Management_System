import React from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { ActivityStatusIds, AttendanceStatusIds } from "@/app/lib/schemaCodes";
import MentorStudentsClient from "./MentorStudentsClient";

export default async function StudentListPage() {
  const session = await getSessionUser();
  if (!session || session.Role !== "MENTOR") redirect("/login");

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const assignedStudents = await prisma.studentMentors.findMany({
    where: {
      CollegeID: session.CollegeID,
      Mentor: { UserID: session.UserID, CollegeID: session.CollegeID },
      OR: [{ ToDate: null }, { ToDate: { gt: now } }],
      Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
    },
    select: {
      FromDate: true,
      ToDate: true,
      Mentor: { select: { User: { select: { Name: true } } } },
      Student: {
        select: {
          StudentSID: true,
          EnrollmentNo: true,
          Department: {
            select: {
              DepartmentName: true,
              Institute: {
                select: {
                  InstituteCode: true,
                  InstituteName: true,
                  DegreeName: true,
                },
              },
            },
          },
          CurrentSem: true,
          User: { select: { Name: true, MobileNo: true, ProfileImagePath: true } },
        },
      },
      MentoringSessions: {
        orderBy: [{ DateOfMentoring: "desc" }, { CreatedAt: "desc" }],
        take: 1,
        select: {
          DateOfMentoring: true,
          NextMentoringDate: true,
          AttendanceStatusID: true,
        },
      },
    },
  });

  const signedUrlMap = await createSignedProfileImageUrls(
    assignedStudents.map((item) => item.Student.User?.ProfileImagePath)
  );

  const students = assignedStudents.map((item) => {
    const isUpcomingPairing = item.FromDate > todayEnd;
    const lastSession = item.MentoringSessions[0];
    let mentoringStatus: "UPCOMING" | "PENDING" | "CONDUCTED" = "CONDUCTED";

    if (isUpcomingPairing) {
      mentoringStatus = "UPCOMING";
    } else if (
      !lastSession ||
      lastSession.AttendanceStatusID === AttendanceStatusIds.ABSENT ||
      (lastSession.NextMentoringDate && lastSession.NextMentoringDate < todayStart)
    ) {
      mentoringStatus = "PENDING";
    }

    return {
      StudentSID: item.Student.StudentSID,
      StudentName: item.Student.User.Name,
      EnrollmentNo: item.Student.EnrollmentNo,
      MobileNo: item.Student.User.MobileNo ?? null,
      Department: item.Student.Department?.DepartmentName ?? null,
      InstituteCode: item.Student.Department?.Institute?.InstituteCode ?? null,
      InstituteName: item.Student.Department?.Institute?.InstituteName ?? null,
      DegreeName: item.Student.Department?.Institute?.DegreeName ?? null,
      CurrentSem: item.Student.CurrentSem,
      pairingStatus: isUpcomingPairing ? ("UPCOMING" as const) : ("ACTIVE" as const),
      fromDate: item.FromDate.toISOString(),
      toDate: item.ToDate ? item.ToDate.toISOString() : null,
      mentoringStatus,
      nextMentoringDate: lastSession?.NextMentoringDate
        ? lastSession.NextMentoringDate.toISOString()
        : null,
      profileImageUrl: item.Student.User?.ProfileImagePath
        ? signedUrlMap[item.Student.User.ProfileImagePath] ?? null
        : null,
    };
  });

  const mentorName =
    assignedStudents[0]?.Mentor?.User?.Name || session.Name || "Your Mentor";

  return <MentorStudentsClient students={students} mentorName={mentorName} />;
}

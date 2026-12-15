import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import React from "react";
import { Users, Clock, Calendar, Phone, Mail, Edit } from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import { Button } from "@/app/components/ui/button";
import {
  ActivityStatusIds,
  AttendanceStatusIds,
  SchemaCodes,
  isValidSID,
} from "@/app/lib/schemaCodes";
import MentorDashboardTablesClient from "./MentorDashboardTablesClient";

export default async function MentorProfileView({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") redirect("/login");

  const { id: rawSid } = await params;
  const mentorSid = rawSid?.trim();
  if (!isValidSID(mentorSid, SchemaCodes.Mentor)) notFound();

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const mentor = await prisma.mentors.findFirst({
    where: { MentorSID: mentorSid, CollegeID: user.CollegeID },
    include: {
      Department: { select: { DepartmentName: true } },
      User: { select: { Name: true, Email: true, MobileNo: true, ProfileImagePath: true } },
    },
  });
  if (!mentor) notFound();

  const activeStudentMentors = await prisma.studentMentors.findMany({
    where: {
      MentorID: mentor.MentorID,
      CollegeID: user.CollegeID,
      Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
      OR: [{ ToDate: null }, { ToDate: { gt: now } }],
    },
    select: {
      StudentMentorSID: true,
      FromDate: true,
      ToDate: true,
      Student: {
        select: {
          StudentSID: true,
          EnrollmentNo: true,
          CurrentSem: true,
          Department: { select: { DepartmentName: true } },
          User: { select: { Name: true, ProfileImagePath: true } },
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

  const signedUrlMap = await createSignedProfileImageUrls([
    mentor.User?.ProfileImagePath,
    ...activeStudentMentors.map((row) => row.Student.User?.ProfileImagePath),
  ]);
  const mentorPhotoUrl = mentor.User?.ProfileImagePath
    ? signedUrlMap[mentor.User.ProfileImagePath] ?? null
    : null;

  const getDaysRemaining = (toDate: Date | null) => {
    if (!toDate) return null;
    const endDay = new Date(toDate);
    endDay.setHours(0, 0, 0, 0);
    return Math.round(
      (endDay.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
    );
  };

  const upcomingPairingsRaw = activeStudentMentors.filter(
    (sm) => sm.FromDate > todayEnd
  );
  const currentPairings = activeStudentMentors.filter(
    (sm) => sm.FromDate <= todayEnd
  );

  const upcomingMeetingsRaw = currentPairings.filter((sm) => {
    const lastSession = sm.MentoringSessions[0];
    return Boolean(
      lastSession?.NextMentoringDate &&
        lastSession.NextMentoringDate >= todayStart
    );
  });

  const pendingListRaw = currentPairings
    .filter((sm) => {
      const lastSession = sm.MentoringSessions[0];
      if (!lastSession) return true;
      const isAbsent =
        lastSession.AttendanceStatusID === AttendanceStatusIds.ABSENT;
      const isOverdue = Boolean(
        lastSession.NextMentoringDate &&
          lastSession.NextMentoringDate < todayStart
      );
      return isAbsent || isOverdue;
    })
    .sort((a, b) => {
      const aDays = getDaysRemaining(a.ToDate);
      const bDays = getDaysRemaining(b.ToDate);
      const aExpiring = aDays !== null && aDays >= 0 && aDays <= 7;
      const bExpiring = bDays !== null && bDays >= 0 && bDays <= 7;
      if (aExpiring && !bExpiring) return -1;
      if (!aExpiring && bExpiring) return 1;
      if (aExpiring && bExpiring) return (aDays as number) - (bDays as number);
      return 0;
    });

  const upcomingMeetings = upcomingMeetingsRaw.map((sm) => ({
    studentMentorSid: sm.StudentMentorSID,
    studentSid: sm.Student.StudentSID,
    studentName: sm.Student.User.Name,
    enrollmentNo: sm.Student.EnrollmentNo,
    departmentName: sm.Student.Department?.DepartmentName ?? null,
    profileImageUrl: sm.Student.User?.ProfileImagePath
      ? signedUrlMap[sm.Student.User.ProfileImagePath] ?? null
      : null,
    nextMentoringDate: sm.MentoringSessions[0]?.NextMentoringDate
      ? sm.MentoringSessions[0].NextMentoringDate.toISOString()
      : null,
  }));

  const pendingStudents = pendingListRaw.map((sm) => {
    const lastSession = sm.MentoringSessions[0];
    return {
      studentMentorSid: sm.StudentMentorSID,
      studentSid: sm.Student.StudentSID,
      studentName: sm.Student.User.Name,
      enrollmentNo: sm.Student.EnrollmentNo,
      departmentName: sm.Student.Department?.DepartmentName ?? null,
      profileImageUrl: sm.Student.User?.ProfileImagePath
        ? signedUrlMap[sm.Student.User.ProfileImagePath] ?? null
        : null,
      fromDate: sm.FromDate.toISOString(),
      isUnmentored: !lastSession,
      isAbsent: lastSession?.AttendanceStatusID === AttendanceStatusIds.ABSENT,
      missedDate: lastSession?.NextMentoringDate
        ? lastSession.NextMentoringDate.toISOString()
        : null,
      daysRemaining: getDaysRemaining(sm.ToDate),
    };
  });

  const upcomingPairings = upcomingPairingsRaw.map((sm) => ({
    studentMentorSid: sm.StudentMentorSID,
    studentSid: sm.Student.StudentSID,
    studentName: sm.Student.User.Name,
    enrollmentNo: sm.Student.EnrollmentNo,
    departmentName: sm.Student.Department?.DepartmentName ?? null,
    currentSem: sm.Student.CurrentSem,
    profileImageUrl: sm.Student.User?.ProfileImagePath
      ? signedUrlMap[sm.Student.User.ProfileImagePath] ?? null
      : null,
    fromDate: sm.FromDate.toISOString(),
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Profile Header */}
      <Card>
        <CardContent className="p-8">
          <div className="flex flex-col md:flex-row gap-6 items-center md:items-start">
            <ProfileAvatar
              name={mentor.User.Name}
              src={mentorPhotoUrl}
              size="xl"
              className="size-24 rounded-2xl bg-primary text-primary-foreground text-3xl"
            />

            <div className="flex-1 text-center md:text-left">
              <div className="flex flex-wrap items-center gap-3 mb-1 justify-center md:justify-start">
                <h1 className="text-3xl font-bold tracking-tight text-foreground">
                  {mentor.User.Name}
                </h1>
                <Link href={`/admin/mentors/${mentor.MentorSID}/edit`}>
                  <Button variant="ghost" size="icon" className="size-8">
                    <Edit className="size-4" />
                  </Button>
                </Link>
              </div>
              <p className="text-muted-foreground text-lg font-medium mb-4">
                {mentor.Department?.DepartmentName?.toUpperCase() || "UNASSIGNED"}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-sm">
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="size-4" />
                  <span className="font-semibold text-foreground">Mobile:</span>{" "}
                  {mentor.User.MobileNo}
                </p>
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="size-4" />
                  <span className="font-semibold text-foreground">Email:</span>{" "}
                  {mentor.User.Email}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats: Counts Only (Upcoming Pairings, Pending Meetings, Upcoming Meetings) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="size-12 rounded-full bg-muted flex items-center justify-center text-foreground">
              <Clock className="size-6" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground font-medium">
                Upcoming Pairings
              </p>
              <h2 className="text-2xl font-bold text-foreground">
                {upcomingPairings.length}
              </h2>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="size-12 rounded-full bg-amber-50 flex items-center justify-center text-amber-600">
              <Users className="size-6" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground font-medium">
                Pending Meetings
              </p>
              <h2 className="text-2xl font-bold text-amber-600">
                {pendingStudents.length}
              </h2>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="size-12 rounded-full bg-muted flex items-center justify-center text-foreground">
              <Calendar className="size-6" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground font-medium">
                Upcoming Meetings
              </p>
              <h2 className="text-2xl font-bold text-foreground">
                {upcomingMeetings.length}
              </h2>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mentor Dashboard Tables: Upcoming Mentoring, Pending Students, Upcoming Pairings */}
      <MentorDashboardTablesClient
        upcomingMeetings={upcomingMeetings}
        pendingStudents={pendingStudents}
        upcomingPairings={upcomingPairings}
      />
    </div>
  );
}

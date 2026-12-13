import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, Calendar, TrendingUp, MessageCircle } from "lucide-react";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { buildStudentReminderMessage, buildWhatsAppUrl } from "@/app/lib/whatsapp";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/app/components/ui/table";
import { EmptyState } from "@/app/components/EmptyState";

const StatCard = ({ label, value, trend, isAlert = false }: any) => (
  <Card className="hover:shadow-md transition-all">
    <CardContent className="p-6 flex flex-col gap-2">
      <div className="flex justify-between items-start">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <div className="p-2 rounded-lg bg-muted">
          <TrendingUp className="size-4 text-foreground" />
        </div>
      </div>
      <p className="text-3xl font-bold text-foreground">{value}</p>
      {trend && (
        <p className={`text-sm font-medium ${isAlert ? "text-destructive" : "text-emerald-600"}`}>
          {trend}
        </p>
      )}
    </CardContent>
  </Card>
);

const MentorshipDashboard = async () => {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "MENTOR") redirect("/login");

  const now = new Date();
  const [mentor, activeStudentMentors] = await Promise.all([
    prisma.mentor.findFirst({
      where: { UserID: sessionUser.UserID, CollegeID: sessionUser.CollegeID },
      select: { MentorID: true, MentorName: true },
    }),
    prisma.studentmentor.findMany({
      where: {
        CollegeID: sessionUser.CollegeID,
        mentor: { UserID: sessionUser.UserID, CollegeID: sessionUser.CollegeID },
        OR: [{ ToDate: null }, { ToDate: { gt: now } }],
      },
      select: {
        StudentMentorID: true,
        student: {
          select: {
            StudentName: true,
            MobileNo: true,
            users: { select: { ProfileImagePath: true } },
          },
        },
        studentmentoring: {
          orderBy: { CreatedAt: "desc" },
          take: 1,
          select: { NextMentoringDate: true, AttendanceStatus: true },
        },
      },
    }),
  ]);

  if (!mentor) return <div>Mentor not found</div>;

  const studentSignedUrlMap = await createSignedProfileImageUrls(
    activeStudentMentors.map((sm) => sm.student.users?.ProfileImagePath)
  );

  const upcomingList = activeStudentMentors.filter((sm) => {
    const lastSession = sm.studentmentoring[0];
    return !lastSession || (lastSession.NextMentoringDate && lastSession.NextMentoringDate >= now);
  });

  const pendingList = activeStudentMentors.filter((sm) => {
    const lastSession = sm.studentmentoring[0];
    return lastSession && lastSession.AttendanceStatus === "ABSENT";
  });

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-foreground tracking-tight">
            Welcome back, {mentor.MentorName}
          </h1>
          <p className="text-muted-foreground mt-1">Summary of mentoring activity.</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard label="Total Students" value={activeStudentMentors.length} />
        <StatCard label="Upcoming Meetings" value={upcomingList.length} />
        <StatCard label="Pending Mentoring" value={pendingList.length}
          trend={pendingList.length > 0 ? "Requires attention" : "Everything clear"}
          isAlert={pendingList.length > 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Upcoming Meetings */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="size-5 text-foreground" />
              Upcoming Mentoring
            </CardTitle>
            <Link href="/mentor/students" className="text-sm text-muted-foreground font-semibold hover:text-foreground">
              View All
            </Link>
          </CardHeader>
          {upcomingList.length === 0 ? (
            <EmptyState
              icon={<Calendar className="size-6" />}
              title="No upcoming mentoring sessions"
              description="You have no upcoming scheduled mentoring sessions right now."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Status</TableHead>
                  <TableHead>Student Name</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {upcomingList.map((sm) => {
                  const lastSession = sm.studentmentoring[0];
                  const dateText = lastSession?.NextMentoringDate
                    ? new Date(lastSession.NextMentoringDate).toLocaleDateString() : "Never Mentored";
                  const waUrl = buildWhatsAppUrl(
                    sm.student.MobileNo,
                    buildStudentReminderMessage({
                      studentName: sm.student.StudentName,
                      mentorName: mentor.MentorName,
                      meetingDate: lastSession?.NextMentoringDate ?? null,
                    })
                  );
                  return (
                    <TableRow key={sm.StudentMentorID}>
                      <TableCell className="text-sm font-medium">{dateText}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ProfileAvatar
                            name={sm.student.StudentName}
                            src={
                              sm.student.users?.ProfileImagePath
                                ? studentSignedUrlMap[sm.student.users.ProfileImagePath]
                                : null
                            }
                            size="sm"
                          />
                          <span className="text-sm font-medium">{sm.student.StudentName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Badge variant="secondary">Upcoming</Badge>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Send WhatsApp reminder to ${sm.student.StudentName}`}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                            >
                              <MessageCircle className="size-3.5" />
                              Remind
                            </a>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Card>

        {/* Pending Students */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="size-5 text-foreground" />
              Pending Students
            </CardTitle>
          </CardHeader>
          {pendingList.length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title="No pending students"
              description="All your mentees are up to date with their recent sessions."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Student Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingList.map((sm) => {
                  const waUrl = buildWhatsAppUrl(
                    sm.student.MobileNo,
                    buildStudentReminderMessage({
                      studentName: sm.student.StudentName,
                      mentorName: mentor.MentorName,
                      isAbsentFollowUp: true,
                    })
                  );
                  return (
                  <TableRow key={sm.StudentMentorID}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ProfileAvatar
                          name={sm.student.StudentName}
                          src={
                            sm.student.users?.ProfileImagePath
                              ? studentSignedUrlMap[sm.student.users.ProfileImagePath]
                              : null
                          }
                          size="sm"
                        />
                        <span className="text-sm font-medium">{sm.student.StudentName}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="destructive">Absent in last session</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Message ${sm.student.StudentName} on WhatsApp`}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                        >
                          <MessageCircle className="size-3.5" />
                          WhatsApp
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">No phone</span>
                      )}
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
};

export default MentorshipDashboard;
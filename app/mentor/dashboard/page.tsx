import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, Calendar, TrendingUp, MessageCircle, Clock } from "lucide-react";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { buildStudentReminderMessage, buildWhatsAppUrl } from "@/app/lib/whatsapp";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/app/components/ui/table";
import { EmptyState } from "@/app/components/EmptyState";
import { ActivityStatusIds, AttendanceStatusIds } from "@/app/lib/schemaCodes";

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
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const [mentor, activeStudentMentors] = await Promise.all([
    prisma.mentors.findFirst({
      where: { UserID: sessionUser.UserID, CollegeID: sessionUser.CollegeID },
      select: { MentorID: true, User: { select: { Name: true } } },
    }),
    prisma.studentMentors.findMany({
      where: {
        CollegeID: sessionUser.CollegeID,
        Mentor: { UserID: sessionUser.UserID, CollegeID: sessionUser.CollegeID },
        Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
        OR: [{ ToDate: null }, { ToDate: { gt: now } }],
      },
      select: {
        StudentMentorID: true,
        FromDate: true,
        ToDate: true,
        Student: {
          select: {
            CurrentSem: true,
            Department: { select: { DepartmentName: true } },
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
    }),
  ]);

  if (!mentor) return <div>Mentor not found</div>;

  const studentSignedUrlMap = await createSignedProfileImageUrls(
    activeStudentMentors.map((sm) => sm.Student.User?.ProfileImagePath)
  );

  const upcomingPairings = activeStudentMentors.filter(
    (sm) => sm.FromDate > todayEnd
  );
  const currentPairings = activeStudentMentors.filter(
    (sm) => sm.FromDate <= todayEnd
  );

  const upcomingList = currentPairings.filter((sm) => {
    const lastSession = sm.MentoringSessions[0];
    return Boolean(
      lastSession?.NextMentoringDate &&
        lastSession.NextMentoringDate >= todayStart
    );
  });

  const getDaysRemaining = (toDate: Date | null) => {
    if (!toDate) return null;
    const endDay = new Date(toDate);
    endDay.setHours(0, 0, 0, 0);
    return Math.round(
      (endDay.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
    );
  };

  const pendingList = currentPairings
    .filter((sm) => {
      const lastSession = sm.MentoringSessions[0];
      if (!lastSession) return true;
      const isAbsent = lastSession.AttendanceStatusID === AttendanceStatusIds.ABSENT;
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

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-foreground tracking-tight">
            Welcome back, {mentor.User.Name}
          </h1>
          <p className="text-muted-foreground mt-1">Summary of mentoring activity.</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard label="Active Mentees" value={currentPairings.length} />
        <StatCard label="Upcoming Pairings" value={upcomingPairings.length} />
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
                {upcomingList.slice(0, 5).map((sm) => {
                  const lastSession = sm.MentoringSessions[0];
                  const dateText = lastSession?.NextMentoringDate
                    ? new Date(lastSession.NextMentoringDate).toLocaleDateString() : "Never Mentored";
                  const waUrl = buildWhatsAppUrl(
                    sm.Student.User.MobileNo,
                    buildStudentReminderMessage({
                      studentName: sm.Student.User.Name,
                      mentorName: mentor.User.Name,
                      meetingDate: lastSession?.NextMentoringDate ?? null,
                    })
                  );
                  return (
                    <TableRow key={sm.StudentMentorID}>
                      <TableCell className="text-sm font-medium">{dateText}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ProfileAvatar
                            name={sm.Student.User.Name}
                            src={
                              sm.Student.User?.ProfileImagePath
                                ? studentSignedUrlMap[sm.Student.User.ProfileImagePath]
                                : null
                            }
                            size="sm"
                          />
                          <span className="text-sm font-medium">{sm.Student.User.Name}</span>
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
                              title={`Send WhatsApp reminder to ${sm.Student.User.Name}`}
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
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="size-5 text-foreground" />
              Pending Students
            </CardTitle>
            <Link href="/mentor/students" className="text-sm text-muted-foreground font-semibold hover:text-foreground">
              View All
            </Link>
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
                {pendingList.slice(0, 5).map((sm) => {
                  const lastSession = sm.MentoringSessions[0];
                  const isAbsent = lastSession?.AttendanceStatusID === AttendanceStatusIds.ABSENT;
                  const isUnmentored = !lastSession;
                  const daysRemaining = getDaysRemaining(sm.ToDate);
                  const isExpiringSoon =
                    daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7;
                  const waUrl = buildWhatsAppUrl(
                    sm.Student.User.MobileNo,
                    buildStudentReminderMessage({
                      studentName: sm.Student.User.Name,
                      mentorName: mentor.User.Name,
                      pairingEndDate: sm.ToDate,
                      isPendingReminder: true,
                      isAbsentFollowUp: isAbsent,
                    })
                  );
                  return (
                  <TableRow
                    key={sm.StudentMentorID}
                    className={
                      isExpiringSoon
                        ? "bg-amber-500/5 hover:bg-amber-500/10"
                        : undefined
                    }
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ProfileAvatar
                          name={sm.Student.User.Name}
                          src={
                            sm.Student.User?.ProfileImagePath
                              ? studentSignedUrlMap[sm.Student.User.ProfileImagePath]
                              : null
                          }
                          size="sm"
                        />
                        <span className="text-sm font-medium">{sm.Student.User.Name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isUnmentored ? (
                          <Badge variant="warning">
                            Paired: {new Date(sm.FromDate).toLocaleDateString()} · Not mentored
                          </Badge>
                        ) : isAbsent ? (
                          <Badge variant="destructive">Absent in last session</Badge>
                        ) : (
                          <Badge variant="warning">
                            Missed:{" "}
                            {lastSession?.NextMentoringDate
                              ? new Date(lastSession.NextMentoringDate).toLocaleDateString()
                              : "Scheduled"}
                          </Badge>
                        )}
                        {isExpiringSoon && (
                          <Badge
                            variant={daysRemaining <= 2 ? "destructive" : "outline"}
                            className={
                              daysRemaining > 2
                                ? "border-amber-500/50 bg-amber-50 text-amber-800"
                                : undefined
                            }
                          >
                            {daysRemaining === 0
                              ? "Ends today"
                              : daysRemaining === 1
                                ? "Ends in 1 day"
                                : `Ends in ${daysRemaining} days`}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Message ${sm.Student.User.Name} on WhatsApp`}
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

      {/* Upcoming Pairings */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Clock className="size-5 text-primary" />
            Upcoming Pairings
          </CardTitle>
          <Link href="/mentor/students" className="text-sm text-muted-foreground font-semibold hover:text-foreground">
            View All
          </Link>
        </CardHeader>
        {upcomingPairings.length === 0 ? (
          <EmptyState
            icon={<Clock className="size-6" />}
            title="No upcoming pairings"
            description="All assigned students are already in active mentorship pairings."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Student Name</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Semester</TableHead>
                <TableHead className="text-right">Start Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {upcomingPairings.slice(0, 5).map((sm) => (
                <TableRow key={sm.StudentMentorID}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <ProfileAvatar
                        name={sm.Student.User.Name}
                        src={
                          sm.Student.User?.ProfileImagePath
                            ? studentSignedUrlMap[sm.Student.User.ProfileImagePath]
                            : null
                        }
                        size="sm"
                      />
                      <span className="text-sm font-medium">
                        {sm.Student.User.Name}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {sm.Student.Department?.DepartmentName || "General"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground font-medium">
                    {sm.Student.CurrentSem ?? "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant="secondary">
                      Starts: {new Date(sm.FromDate).toLocaleDateString()}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
};

export default MentorshipDashboard;
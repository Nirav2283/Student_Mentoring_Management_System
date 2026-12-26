import { getSessionUser } from "@/app/lib/auth";
import { getCollegeEntitlements } from "@/app/lib/planEntitlements";
import { prisma } from "@/app/lib/prisma";
import { redirect } from "next/navigation";
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { GraduationCap, Users, MessageSquare } from "lucide-react";
import SendRemindersCard from "@/app/components/SendRemindersCard";
import WeeklyMentoringChart, { type WeeklyDayPoint } from "@/app/components/WeeklyMentoringChart";
import CurrentMentorStatusCard from "@/app/components/CurrentMentorStatusCard";
import { createSignedProfileImageUrls } from "@/app/lib/supabaseStorage";
import { ActivityStatusIds } from "@/app/lib/schemaCodes";

const StatCard = ({ icon: Icon, label, value, trend, subtext }: any) => (
  <Card className="hover:shadow-md transition-all">
    <CardContent className="p-6">
      <div className="flex justify-between items-start mb-4">
        <div className="p-3 rounded-xl bg-muted">
          <Icon className="size-6 text-foreground" />
        </div>
        <Badge variant="success">{trend}</Badge>
      </div>
      <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-wider">
        {label}
      </h3>
      <div className="flex items-baseline gap-2 mt-1">
        <p className="text-3xl font-bold text-foreground">{value}</p>
        <span className="text-xs text-muted-foreground font-medium">{subtext}</span>
      </div>
    </CardContent>
  </Card>
);

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") redirect("/login");

  const CollegeID = user.CollegeID;

  const now = new Date();
  const windowStart = new Date(now);
  windowStart.setHours(0, 0, 0, 0);

  const twoDaysEnd = new Date(windowStart);
  twoDaysEnd.setDate(twoDaysEnd.getDate() + 2);
  twoDaysEnd.setHours(23, 59, 59, 999);

  const sevenDaysEnd = new Date(windowStart);
  sevenDaysEnd.setDate(sevenDaysEnd.getDate() + 7);
  sevenDaysEnd.setHours(23, 59, 59, 999);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    entitlements,
    studentCount,
    mentors,
    sessionsByDeptRaw,
    studentsWithSessions,
    upcomingCountTwoDays,
    upcomingCountSevenDays,
  ] = await Promise.all([
    getCollegeEntitlements(CollegeID),
    prisma.students.count({
      where: { CollegeID, ActivityStatusID: ActivityStatusIds.ACTIVE },
    }),
    prisma.mentors.findMany({
      where: { CollegeID },
      select: {
        MentorID: true,
        MentorSID: true,
        User: { select: { Name: true, ProfileImagePath: true } },
        Department: { select: { DepartmentName: true } },
        StudentMentors: {
          where: {
            CollegeID,
            OR: [{ ToDate: null }, { ToDate: { gt: now } }],
            Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
          },
          select: { StudentMentorID: true },
        },
      },
    }),
    prisma.mentoringSessions.findMany({
      where: { StudentMentor: { CollegeID } },
      select: {
        DateOfMentoring: true,
        StudentMentor: {
          select: {
            StudentID: true,
            MentorID: true,
            Mentor: {
              select: { Department: { select: { DepartmentName: true } } },
            },
          },
        },
      },
    }),
    prisma.students.count({
      where: {
        CollegeID,
        ActivityStatusID: ActivityStatusIds.ACTIVE,
        StudentMentors: { some: { MentoringSessions: { some: {} } } },
      },
    }),
    prisma.mentoringSessions.count({
      where: {
        StudentMentor: {
          CollegeID,
          Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
          OR: [{ ToDate: null }, { ToDate: { gt: now } }],
        },
        OR: [
          {
            DateOfMentoring: null,
            AttendanceStatusID: null,
            ScheduledMeetingDate: { gte: windowStart, lte: twoDaysEnd },
          },
          { NextMentoringDate: { gte: windowStart, lte: twoDaysEnd } },
        ],
      },
    }),
    prisma.mentoringSessions.count({
      where: {
        StudentMentor: {
          CollegeID,
          Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
          OR: [{ ToDate: null }, { ToDate: { gt: now } }],
        },
        OR: [
          {
            DateOfMentoring: null,
            AttendanceStatusID: null,
            ScheduledMeetingDate: { gte: windowStart, lte: sevenDaysEnd },
          },
          { NextMentoringDate: { gte: windowStart, lte: sevenDaysEnd } },
        ],
      },
    }),
  ]);

  const mentorCount = mentors.length;
  const sessions = sessionsByDeptRaw.length;

  const deptCounts: Record<string, number> = {};
  const sessionsThisMonthByMentor: Record<number, number> = {};
  const dailyStudentSets: Record<string, Set<number>> = {};
  const dailySessionCounts: Record<string, number> = {};

  sessionsByDeptRaw.forEach((s) => {
    const dept = s.StudentMentor.Mentor?.Department?.DepartmentName || "General";
    deptCounts[dept] = (deptCounts[dept] || 0) + 1;
    if (s.DateOfMentoring) {
      const dateKey = s.DateOfMentoring.toISOString().slice(0, 10);
      if (!dailyStudentSets[dateKey]) dailyStudentSets[dateKey] = new Set();
      dailyStudentSets[dateKey].add(s.StudentMentor.StudentID);
      dailySessionCounts[dateKey] = (dailySessionCounts[dateKey] || 0) + 1;

      if (s.DateOfMentoring >= monthStart) {
        const mId = s.StudentMentor.MentorID;
        sessionsThisMonthByMentor[mId] = (sessionsThisMonthByMentor[mId] || 0) + 1;
      }
    }
  });

  // Build Monday-Sunday buckets for the current week
  const dayOfWeek = now.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const formatLocalKey = (d: Date) =>
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const todayKey = formatLocalKey(now);

  const weeklyData: WeeklyDayPoint[] = Array.from({ length: 7 }, (_, i) => {
    const dayDate = new Date(
      weekStart.getFullYear(),
      weekStart.getMonth(),
      weekStart.getDate() + i
    );
    const key = formatLocalKey(dayDate);
    const studentSet = dailyStudentSets[key];
    return {
      dayShort: dayDate.toLocaleDateString("en-US", { weekday: "short" }),
      dayFull: dayDate.toLocaleDateString("en-US", { weekday: "long" }),
      dateLabel: dayDate.toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
      }),
      studentsMentored: studentSet ? studentSet.size : 0,
      sessionsCount: dailySessionCounts[key] || 0,
      isToday: key === todayKey,
    };
  });

  const mentorSignedUrlMap = await createSignedProfileImageUrls(
    mentors.map((m) => m.User?.ProfileImagePath)
  );

  const mentorsWithWorkload = [...mentors]
    .map((m) => ({
      ...m,
      MentorName: m.User.Name,
      activeMentees: m.StudentMentors.length,
      sessionsThisMonth: sessionsThisMonthByMentor[m.MentorID] || 0,
      profileImageUrl: m.User?.ProfileImagePath
        ? mentorSignedUrlMap[m.User.ProfileImagePath] ?? null
        : null,
    }))
    .sort((a, b) => b.activeMentees - a.activeMentees);

  const chartData = Object.entries(deptCounts).map(([name, count]) => ({ name, count }));

  const participationRate = studentCount > 0
    ? Math.round((studentsWithSessions / studentCount) * 100) : 0;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* 4-Column Stats Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <StatCard icon={GraduationCap} label="Total Students" value={studentCount} trend="+12%" subtext="active" />
        <StatCard icon={Users} label="Total Mentors" value={mentorCount} trend="+5%" subtext="verified" />
        <StatCard icon={MessageSquare} label="Total Sessions" value={sessions} trend="+24%" subtext="all time" />
      </section>

      {/* Automated Reminders Card */}
      {entitlements.features.featEmailReminders && (
        <SendRemindersCard
          upcomingCountTwoDays={upcomingCountTwoDays}
          upcomingCountSevenDays={upcomingCountSevenDays}
        />
      )}

      {/* Weekly Mentoring Graph */}
      <WeeklyMentoringChart data={weeklyData} />

      {/* Analytics Visualization Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart: Sessions by Dept */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Sessions by Department</CardTitle>
              <Badge variant="secondary" className="text-[10px]">Live Data</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between h-48 gap-4">
              {chartData.length > 0 ? (
                chartData.map((dept, i) => {
                  const maxCount = Math.max(...chartData.map((d) => d.count), 1);
                  const barHeight = (dept.count / maxCount) * 100;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full">
                      <div className="w-full bg-muted rounded-t-lg relative h-full overflow-hidden">
                        <div
                          className="absolute bottom-0 w-full bg-primary rounded-t-lg transition-all hover:bg-primary/80 flex items-center justify-center"
                          style={{ height: `${barHeight}%` }}
                        >
                          {barHeight > 15 && (
                            <span className="text-[10px] font-bold text-primary-foreground mb-1">
                              {dept.count}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-muted-foreground truncate w-full text-center" title={dept.name}>
                        {dept.name.substring(0, 4).toUpperCase()}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm italic">
                  No session data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Engagement Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Engagement Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Student Participation Rate</span>
                  <span className="font-bold">{participationRate}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-500"
                    style={{ width: `${participationRate}%` }}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity / Status */}
      <CurrentMentorStatusCard
        mentors={mentorsWithWorkload.map((m) => ({
          MentorSID: m.MentorSID,
          MentorName: m.MentorName,
          departmentName: m.Department?.DepartmentName ?? null,
          activeMentees: m.activeMentees,
          sessionsThisMonth: m.sessionsThisMonth,
          profileImageUrl: m.profileImageUrl,
        }))}
      />
    </div>
  );
}

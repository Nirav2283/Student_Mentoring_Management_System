import React from 'react';
import { redirect } from 'next/navigation';
import { prisma } from '@/app/lib/prisma';
import { getSessionUser } from '@/app/lib/auth';
import { getCollegeEntitlements } from '@/app/lib/planEntitlements';
import { FeatureLockedNotice } from '@/app/components/LimitReachedModal';
import {
  ActivityStatusIds,
  AttendanceStatusIds,
  StressLevelIds,
} from '@/app/lib/schemaCodes';
import ReportsClient from '../../ui/ReportsClient';

export const dynamic = 'force-dynamic';

const ReportsPage = async () => {
  const user = await getSessionUser();
  if (!user || user.Role !== 'ADMIN') redirect('/login');

  const CollegeID = user.CollegeID;
  const entitlements = await getCollegeEntitlements(CollegeID);
  if (!entitlements.features.featReportsAnalytics) {
    return (
      <FeatureLockedNotice
        featureName="Reports & Analytics"
        planName={entitlements.planName}
        hasActivePlan={entitlements.hasActivePlan}
      />
    );
  }

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);
  const currentYear = now.getFullYear();
  const startOfMonth = new Date(currentYear, now.getMonth(), 1);
  const endOfMonth = new Date(currentYear, now.getMonth() + 1, 0, 23, 59, 59, 999);

  const [
    totalStudents,
    totalMentors,
    totalSessions,
    activeStudentMentors,
    monthlySessions,
    sessionsWithStatus,
    presentSessions,
    mentorFeedbackAgg,
    college,
    departments,
    allDeptSessions,
  ] = await Promise.all([
    prisma.students.count({ where: { CollegeID, ActivityStatusID: ActivityStatusIds.ACTIVE } }),
    prisma.mentors.count({ where: { CollegeID } }),
    prisma.mentoringSessions.count({ where: { StudentMentor: { CollegeID } } }),
    prisma.studentMentors.findMany({
      where: {
        CollegeID,
        Student: { ActivityStatusID: ActivityStatusIds.ACTIVE },
        FromDate: { lte: todayEnd },
        OR: [{ ToDate: null }, { ToDate: { gt: now } }],
      },
      select: {
        StudentMentorID: true,
        MentoringSessions: {
          orderBy: [{ DateOfMentoring: 'desc' }, { CreatedAt: 'desc' }],
          take: 1,
          select: {
            NextMentoringDate: true,
            AttendanceStatusID: true,
          },
        },
      },
    }),
    prisma.mentoringSessions.count({
      where: {
        StudentMentor: { CollegeID },
        DateOfMentoring: { gte: startOfMonth, lte: endOfMonth },
      },
    }),
    prisma.mentoringSessions.count({
      where: {
        StudentMentor: { CollegeID },
        AttendanceStatusID: { not: null },
      },
    }),
    prisma.mentoringSessions.count({
      where: {
        StudentMentor: { CollegeID },
        AttendanceStatusID: AttendanceStatusIds.PRESENT,
      },
    }),
    prisma.mentors.aggregate({
      where: { CollegeID, Feedback: { not: null } },
      _avg: { Feedback: true },
    }),
    prisma.colleges.findUnique({
      where: { CollegeID },
      select: { CollegeName: true },
    }),
    prisma.departments.findMany({
      where: { CollegeID },
      orderBy: { DepartmentName: 'asc' },
      select: {
        DepartmentID: true,
        DepartmentSID: true,
        DepartmentName: true,
        DepartmentCode: true,
        _count: {
          select: {
            Students: { where: { ActivityStatusID: ActivityStatusIds.ACTIVE } },
            Mentors: true,
          },
        },
      },
    }),
    prisma.mentoringSessions.findMany({
      where: { StudentMentor: { CollegeID } },
      select: {
        DateOfMentoring: true,
        AttendanceStatusID: true,
        StressLevelID: true,
        StudentMentor: {
          select: {
            StudentID: true,
            Student: { select: { DepartmentID: true } },
            Mentor: { select: { DepartmentID: true } },
          },
        },
      },
    }),
  ]);

  const pendingSessions = activeStudentMentors.filter((sm) => {
    const lastSession = sm.MentoringSessions[0];
    if (!lastSession) return true;
    const isAbsent = lastSession.AttendanceStatusID === AttendanceStatusIds.ABSENT;
    const isOverdue = Boolean(
      lastSession.NextMentoringDate && lastSession.NextMentoringDate < todayStart
    );
    return isAbsent || isOverdue;
  }).length;

  const attendanceStats =
    sessionsWithStatus > 0 ? (presentSessions / sessionsWithStatus) * 100 : 0;

  const avgRatingMentor = mentorFeedbackAgg._avg.Feedback
    ? mentorFeedbackAgg._avg.Feedback.toFixed(1)
    : 'N/A';

  const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  type MonthBucket = {
    total: number;
    present: number;
    absent: number;
    pending: number;
    highStress: number;
    studentIds: Set<number>;
  };

  const yearBuckets = new Map<number, MonthBucket[]>();
  const getOrCreateYear = (yr: number) => {
    let arr = yearBuckets.get(yr);
    if (!arr) {
      arr = Array.from({ length: 12 }, () => ({
        total: 0,
        present: 0,
        absent: 0,
        pending: 0,
        highStress: 0,
        studentIds: new Set<number>(),
      }));
      yearBuckets.set(yr, arr);
    }
    return arr;
  };

  // Always provide current year and previous year for comparison
  getOrCreateYear(currentYear);
  getOrCreateYear(currentYear - 1);

  let highStressCases = 0;
  let absentSessions = 0;
  const deptSessionAgg = new Map<
    number,
    { total: number; present: number; withStatus: number; highStress: number }
  >();

  for (const s of allDeptSessions) {
    if (s.StressLevelID === StressLevelIds.HIGH) highStressCases++;
    if (s.AttendanceStatusID === AttendanceStatusIds.ABSENT) absentSessions++;

    if (s.DateOfMentoring) {
      const dt = new Date(s.DateOfMentoring);
      const yr = dt.getFullYear();
      const mo = dt.getMonth();
      const bucket = getOrCreateYear(yr)[mo];
      bucket.total++;
      if (s.AttendanceStatusID === AttendanceStatusIds.PRESENT) {
        bucket.present++;
      } else if (s.AttendanceStatusID === AttendanceStatusIds.ABSENT) {
        bucket.absent++;
      } else {
        bucket.pending++;
      }
      if (s.StressLevelID === StressLevelIds.HIGH) {
        bucket.highStress++;
      }
      bucket.studentIds.add(s.StudentMentor.StudentID);
    }

    const deptId =
      s.StudentMentor.Student.DepartmentID ?? s.StudentMentor.Mentor.DepartmentID;
    if (!deptId) continue;

    const entry = deptSessionAgg.get(deptId) ?? {
      total: 0,
      present: 0,
      withStatus: 0,
      highStress: 0,
    };
    entry.total++;
    if (s.AttendanceStatusID != null) {
      entry.withStatus++;
      if (s.AttendanceStatusID === AttendanceStatusIds.PRESENT) entry.present++;
    }
    if (s.StressLevelID === StressLevelIds.HIGH) entry.highStress++;
    deptSessionAgg.set(deptId, entry);
  }

  // Reflect live pending students count (from Mentor Dashboard logic) in the current month's bucket
  getOrCreateYear(currentYear)[now.getMonth()].pending = pendingSessions;

  const availableYears = Array.from(yearBuckets.keys()).sort((a, b) => b - a);
  const yearlyMonthlyStats: Record<
    number,
    Array<{
      monthIndex: number;
      month: string;
      total: number;
      present: number;
      absent: number;
      pending: number;
      highStress: number;
      uniqueStudents: number;
    }>
  > = {};

  for (const yr of availableYears) {
    const buckets = yearBuckets.get(yr)!;
    yearlyMonthlyStats[yr] = buckets.map((b, idx) => ({
      monthIndex: idx,
      month: MONTH_LABELS[idx],
      total: b.total,
      present: b.present,
      absent: b.absent,
      pending: b.pending,
      highStress: b.highStress,
      uniqueStudents: b.studentIds.size,
    }));
  }

  const departmentStats = departments.map((d) => {
    const agg = deptSessionAgg.get(d.DepartmentID) ?? {
      total: 0,
      present: 0,
      withStatus: 0,
      highStress: 0,
    };
    return {
      departmentSid: d.DepartmentSID,
      departmentName: d.DepartmentName,
      departmentCode: d.DepartmentCode,
      totalStudents: d._count.Students,
      totalMentors: d._count.Mentors,
      totalSessions: agg.total,
      highStressCases: agg.highStress,
      attendanceRate: agg.withStatus > 0 ? (agg.present / agg.withStatus) * 100 : 0,
    };
  });

  return (
    <ReportsClient
      collegeName={college?.CollegeName || 'College'}
      totalStudents={totalStudents}
      totalMentors={totalMentors}
      totalSessions={totalSessions}
      pendingSessions={pendingSessions}
      presentSessions={presentSessions}
      absentSessions={absentSessions}
      avgRatingMentor={avgRatingMentor}
      avgRatingStudent="4.2"
      monthlySessions={monthlySessions}
      attendanceStats={attendanceStats}
      highStressCases={highStressCases}
      departmentStats={departmentStats}
      availableYears={availableYears}
      yearlyMonthlyStats={yearlyMonthlyStats}
      canPrintRecords={entitlements.features.featPrintRecords}
    />
  );
};

export default ReportsPage;

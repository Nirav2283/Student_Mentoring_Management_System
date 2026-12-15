import React from 'react';
import { redirect } from 'next/navigation';
import { prisma } from '@/app/lib/prisma';
import { getSessionUser } from '@/app/lib/auth';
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

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const endOfYear = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);

  const [
    totalStudents,
    totalMentors,
    totalSessions,
    pendingSessions,
    monthlySessions,
    sessionsWithStatus,
    presentSessions,
    yearSessions,
    mentorFeedbackAgg,
    college,
    departments,
    allDeptSessions,
  ] = await Promise.all([
    prisma.students.count({ where: { CollegeID, ActivityStatusID: ActivityStatusIds.ACTIVE } }),
    prisma.mentors.count({ where: { CollegeID } }),
    prisma.mentoringSessions.count({ where: { StudentMentor: { CollegeID } } }),
    prisma.mentoringSessions.count({
      where: { StudentMentor: { CollegeID }, AttendanceStatusID: null },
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
    prisma.mentoringSessions.findMany({
      where: {
        StudentMentor: { CollegeID },
        DateOfMentoring: { gte: startOfYear, lte: endOfYear },
      },
      select: { DateOfMentoring: true },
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
        AttendanceStatusID: true,
        StressLevelID: true,
        StudentMentor: {
          select: {
            Student: { select: { DepartmentID: true } },
            Mentor: { select: { DepartmentID: true } },
          },
        },
      },
    }),
  ]);

  const attendanceStats =
    sessionsWithStatus > 0 ? (presentSessions / sessionsWithStatus) * 100 : 0;

  const chartData = new Array(12).fill(0);
  yearSessions.forEach((session) => {
    if (session.DateOfMentoring) {
      const month = new Date(session.DateOfMentoring).getMonth();
      chartData[month]++;
    }
  });

  const avgRatingMentor = mentorFeedbackAgg._avg.Feedback
    ? mentorFeedbackAgg._avg.Feedback.toFixed(1)
    : 'N/A';

  let highStressCases = 0;
  const deptSessionAgg = new Map<
    number,
    { total: number; present: number; withStatus: number; highStress: number }
  >();

  for (const s of allDeptSessions) {
    if (s.StressLevelID === StressLevelIds.HIGH) highStressCases++;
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
      avgRatingMentor={avgRatingMentor}
      avgRatingStudent="4.2"
      monthlySessions={monthlySessions}
      attendanceStats={attendanceStats}
      highStressCases={highStressCases}
      departmentStats={departmentStats}
      chartData={chartData}
    />
  );
};

export default ReportsPage;

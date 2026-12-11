import React from 'react';
import { redirect } from 'next/navigation';
import { prisma } from '@/app/lib/prisma';
import { getSessionUser } from '@/app/lib/auth';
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
    prisma.student.count({ where: { CollegeID, Status: true } }),
    prisma.mentor.count({ where: { CollegeID } }),
    prisma.studentmentoring.count({ where: { studentmentor: { CollegeID } } }),
    prisma.studentmentoring.count({
      where: { studentmentor: { CollegeID }, AttendanceStatus: null },
    }),
    prisma.studentmentoring.count({
      where: {
        studentmentor: { CollegeID },
        DateOfMentoring: { gte: startOfMonth, lte: endOfMonth },
      },
    }),
    prisma.studentmentoring.count({
      where: {
        studentmentor: { CollegeID },
        AttendanceStatus: { not: null },
      },
    }),
    prisma.studentmentoring.count({
      where: {
        studentmentor: { CollegeID },
        AttendanceStatus: 'PRESENT',
      },
    }),
    prisma.studentmentoring.findMany({
      where: {
        studentmentor: { CollegeID },
        DateOfMentoring: { gte: startOfYear, lte: endOfYear },
      },
      select: { DateOfMentoring: true },
    }),
    prisma.mentor.aggregate({
      where: { CollegeID, Feedback: { not: null } },
      _avg: { Feedback: true },
    }),
    prisma.college.findUnique({
      where: { CollegeID },
      select: { CollegeName: true },
    }),
    prisma.department.findMany({
      where: { CollegeID },
      orderBy: { DepartmentName: 'asc' },
      select: {
        DepartmentID: true,
        DepartmentName: true,
        DepartmentCode: true,
        _count: {
          select: {
            student: { where: { NOT: { Status: false } } },
            mentor: true,
          },
        },
      },
    }),
    prisma.studentmentoring.findMany({
      where: { studentmentor: { CollegeID } },
      select: {
        AttendanceStatus: true,
        StressLevel: true,
        studentmentor: {
          select: {
            student: { select: { DepartmentID: true } },
            mentor: { select: { DepartmentID: true } },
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
    if (s.StressLevel === 'HIGH') highStressCases++;
    const deptId =
      s.studentmentor.student.DepartmentID ?? s.studentmentor.mentor.DepartmentID;
    if (!deptId) continue;

    const entry = deptSessionAgg.get(deptId) ?? {
      total: 0,
      present: 0,
      withStatus: 0,
      highStress: 0,
    };
    entry.total++;
    if (s.AttendanceStatus) {
      entry.withStatus++;
      if (s.AttendanceStatus === 'PRESENT') entry.present++;
    }
    if (s.StressLevel === 'HIGH') entry.highStress++;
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
      departmentId: d.DepartmentID,
      departmentName: d.DepartmentName,
      departmentCode: d.DepartmentCode,
      totalStudents: d._count.student,
      totalMentors: d._count.mentor,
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

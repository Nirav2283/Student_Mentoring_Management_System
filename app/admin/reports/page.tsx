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

  return (
    <ReportsClient
      totalStudents={totalStudents}
      totalMentors={totalMentors}
      totalSessions={totalSessions}
      pendingSessions={pendingSessions}
      avgRatingMentor={avgRatingMentor}
      avgRatingStudent="4.2"
      monthlySessions={monthlySessions}
      attendanceStats={attendanceStats}
      chartData={chartData}
    />
  );
};

export default ReportsPage;

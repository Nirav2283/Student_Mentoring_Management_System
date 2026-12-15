import { tool } from "ai";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import {
  ActivityStatusIds,
  AttendanceStatusCodeById,
  AttendanceStatusIds,
  LearnerTypeCodeById,
  LearnerTypeIds,
  StressLevelCodeById,
  StressLevelIds,
} from "@/app/lib/schemaCodes";

const MAX_LIMIT = 25;

function clampLimit(limit?: number) {
  if (!limit || Number.isNaN(limit)) return 15;
  return Math.min(Math.max(1, Math.floor(limit)), MAX_LIMIT);
}

function activeAssignmentFilter(now: Date) {
  return {
    OR: [{ ToDate: null }, { ToDate: { gt: now } }],
  };
}

function formatDate(value: Date | null | undefined) {
  return value ? value.toISOString().split("T")[0] : null;
}

/**
 * Builds read-only AI tools strictly scoped to the authenticated admin's CollegeID.
 * Never exposes internal primary-key IDs or internal route paths.
 */
export function createAdminAiTools(collegeId: number) {
  return {
    getCollegeOverview: tool({
      description:
        "Get a high-level summary of the college: total/active students, total mentors, unassigned students count, and mentoring session attendance and stress level counts.",
      inputSchema: z.object({}),
      execute: async () => {
        const now = new Date();
        const activeFilter = activeAssignmentFilter(now);

        const [
          totalStudents,
          activeStudents,
          totalMentors,
          unassignedStudents,
          totalSessions,
          presentSessions,
          absentSessions,
          pendingSessions,
          highStressSessions,
          mediumStressSessions,
          lowStressSessions,
        ] = await Promise.all([
          prisma.students.count({ where: { CollegeID: collegeId } }),
          prisma.students.count({
            where: { CollegeID: collegeId, ActivityStatusID: ActivityStatusIds.ACTIVE },
          }),
          prisma.mentors.count({ where: { CollegeID: collegeId } }),
          prisma.students.count({
            where: {
              CollegeID: collegeId,
              NOT: { StudentMentors: { some: activeFilter } },
            },
          }),
          prisma.mentoringSessions.count({
            where: { StudentMentor: { CollegeID: collegeId } },
          }),
          prisma.mentoringSessions.count({
            where: {
              StudentMentor: { CollegeID: collegeId },
              AttendanceStatusID: AttendanceStatusIds.PRESENT,
            },
          }),
          prisma.mentoringSessions.count({
            where: {
              StudentMentor: { CollegeID: collegeId },
              AttendanceStatusID: AttendanceStatusIds.ABSENT,
            },
          }),
          prisma.mentoringSessions.count({
            where: {
              StudentMentor: { CollegeID: collegeId },
              AttendanceStatusID: null,
            },
          }),
          prisma.mentoringSessions.count({
            where: {
              StudentMentor: { CollegeID: collegeId },
              StressLevelID: StressLevelIds.HIGH,
            },
          }),
          prisma.mentoringSessions.count({
            where: {
              StudentMentor: { CollegeID: collegeId },
              StressLevelID: StressLevelIds.MEDIUM,
            },
          }),
          prisma.mentoringSessions.count({
            where: {
              StudentMentor: { CollegeID: collegeId },
              StressLevelID: StressLevelIds.LOW,
            },
          }),
        ]);

        return {
          students: {
            total: totalStudents,
            active: activeStudents,
            inactive: totalStudents - activeStudents,
            unassignedToMentor: unassignedStudents,
          },
          mentors: {
            total: totalMentors,
          },
          sessions: {
            total: totalSessions,
            present: presentSessions,
            absent: absentSessions,
            pending: pendingSessions,
            stressBreakdown: {
              high: highStressSessions,
              medium: mediumStressSessions,
              low: lowStressSessions,
            },
          },
        };
      },
    }),

    searchStudents: tool({
      description:
        "Search students in the college by name, enrollment number, email, department, semester, or active status. Returns matching students with their currently assigned mentor and latest session summary.",
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe("Partial match on student name, enrollment number, email, or department."),
        department: z.string().optional().describe("Filter by department name (partial match)."),
        semester: z.number().int().min(1).max(12).optional().describe("Filter by CurrentSem."),
        status: z
          .enum(["active", "inactive", "all"])
          .optional()
          .describe("Filter by student active status."),
        limit: z.number().int().min(1).max(25).optional().describe("Max results (default 15, max 25)."),
      }),
      execute: async ({ query, department, semester, status, limit }) => {
        const now = new Date();
        const trimmedQuery = query?.trim();
        const trimmedDept = department?.trim();

        const students = await prisma.students.findMany({
          where: {
            CollegeID: collegeId,
            ...(trimmedDept
              ? { Department: { DepartmentName: { contains: trimmedDept, mode: "insensitive" } } }
              : {}),
            ...(typeof semester === "number" ? { CurrentSem: semester } : {}),
            ...(status === "active"
              ? { ActivityStatusID: ActivityStatusIds.ACTIVE }
              : status === "inactive"
                ? { ActivityStatusID: ActivityStatusIds.INACTIVE }
                : {}),
            ...(trimmedQuery
              ? {
                  OR: [
                    { User: { Name: { contains: trimmedQuery, mode: "insensitive" } } },
                    { EnrollmentNo: { contains: trimmedQuery, mode: "insensitive" } },
                    { User: { Email: { contains: trimmedQuery, mode: "insensitive" } } },
                    { Department: { DepartmentName: { contains: trimmedQuery, mode: "insensitive" } } },
                  ],
                }
              : {}),
          },
          take: clampLimit(limit),
          orderBy: { User: { Name: "asc" } },
          select: {
            EnrollmentNo: true,
            Department: { select: { DepartmentName: true } },
            CurrentSem: true,
            ActivityStatusID: true,
            User: { select: { Name: true, Email: true, MobileNo: true } },
            StudentMentors: {
              where: activeAssignmentFilter(now),
              orderBy: { CreatedAt: "desc" },
              take: 1,
              select: {
                Mentor: {
                  select: {
                    User: { select: { Name: true } },
                    Department: { select: { DepartmentName: true } },
                  },
                },
                MentoringSessions: {
                  orderBy: { DateOfMentoring: "desc" },
                  take: 1,
                  select: {
                    DateOfMentoring: true,
                    StressLevelID: true,
                    AttendanceStatusID: true,
                    LearnerTypeID: true,
                  },
                },
              },
            },
          },
        });

        return {
          count: students.length,
          students: students.map((s) => {
            const activeAssignment = s.StudentMentors[0];
            const latestSession = activeAssignment?.MentoringSessions[0];
            return {
              name: s.User.Name,
              enrollmentNo: s.EnrollmentNo,
              department: s.Department?.DepartmentName ?? null,
              semester: s.CurrentSem,
              isActive: s.ActivityStatusID === ActivityStatusIds.ACTIVE,
              email: s.User.Email,
              mobileNo: s.User.MobileNo,
              currentMentor: activeAssignment
                ? {
                    name: activeAssignment.Mentor.User.Name,
                    department: activeAssignment.Mentor.Department?.DepartmentName ?? null,
                  }
                : null,
              latestSession: latestSession
                ? {
                    date: formatDate(latestSession.DateOfMentoring),
                    stressLevel: latestSession.StressLevelID
                      ? StressLevelCodeById[latestSession.StressLevelID] ?? null
                      : null,
                    attendanceStatus: latestSession.AttendanceStatusID
                      ? AttendanceStatusCodeById[latestSession.AttendanceStatusID] ?? null
                      : null,
                    learnerType: latestSession.LearnerTypeID
                      ? LearnerTypeCodeById[latestSession.LearnerTypeID] ?? null
                      : null,
                  }
                : null,
            };
          }),
        };
      },
    }),

    getStudentDetail: tool({
      description:
        "Get detailed profile, mentor history, and recent mentoring sessions for a specific student by enrollmentNo or studentName.",
      inputSchema: z.object({
        enrollmentNo: z.string().optional().describe("Exact EnrollmentNo."),
        studentName: z.string().optional().describe("Student name (partial match)."),
      }),
      execute: async ({ enrollmentNo, studentName }) => {
        if (!enrollmentNo && !studentName) {
          return { error: "Provide either enrollmentNo or studentName." };
        }

        const student = await prisma.students.findFirst({
          where: {
            CollegeID: collegeId,
            ...(enrollmentNo
              ? { EnrollmentNo: { equals: enrollmentNo.trim(), mode: "insensitive" } }
              : {}),
            ...(studentName
              ? { User: { Name: { contains: studentName.trim(), mode: "insensitive" } } }
              : {}),
          },
          select: {
            EnrollmentNo: true,
            Department: { select: { DepartmentName: true } },
            CurrentSem: true,
            ActivityStatusID: true,
            Description: true,
            User: { select: { Name: true, Email: true, MobileNo: true } },
            StudentMentors: {
              orderBy: { FromDate: "desc" },
              select: {
                FromDate: true,
                ToDate: true,
                Mentor: {
                  select: {
                    Department: { select: { DepartmentName: true } },
                    User: { select: { Name: true, Email: true } },
                  },
                },
                MentoringSessions: {
                  orderBy: { DateOfMentoring: "desc" },
                  take: 10,
                  select: {
                    DateOfMentoring: true,
                    ScheduledMeetingDate: true,
                    NextMentoringDate: true,
                    AttendanceStatusID: true,
                    StressLevelID: true,
                    LearnerTypeID: true,
                    IssuesDiscussed: true,
                    MentoringMeetingAgenda: true,
                    StudentsOpinion: true,
                    ParentsOpinion: true,
                    StaffOpinion: true,
                    IsParentPresent: true,
                  },
                },
              },
            },
          },
        });

        if (!student) {
          return { error: "No matching student found in this college." };
        }

        return {
          name: student.User.Name,
          enrollmentNo: student.EnrollmentNo,
          department: student.Department?.DepartmentName ?? null,
          semester: student.CurrentSem,
          isActive: student.ActivityStatusID === ActivityStatusIds.ACTIVE,
          email: student.User.Email,
          mobileNo: student.User.MobileNo,
          description: student.Description,
          assignments: student.StudentMentors.map((a) => ({
            fromDate: formatDate(a.FromDate),
            toDate: formatDate(a.ToDate),
            mentor: {
              name: a.Mentor.User.Name,
              department: a.Mentor.Department?.DepartmentName ?? null,
              email: a.Mentor.User.Email,
            },
            recentSessions: a.MentoringSessions.map((m) => ({
              dateOfMentoring: formatDate(m.DateOfMentoring),
              scheduledMeetingDate: formatDate(m.ScheduledMeetingDate),
              nextMentoringDate: formatDate(m.NextMentoringDate),
              attendanceStatus: m.AttendanceStatusID
                ? AttendanceStatusCodeById[m.AttendanceStatusID] ?? null
                : null,
              stressLevel: m.StressLevelID
                ? StressLevelCodeById[m.StressLevelID] ?? null
                : null,
              learnerType: m.LearnerTypeID
                ? LearnerTypeCodeById[m.LearnerTypeID] ?? null
                : null,
              agenda: m.MentoringMeetingAgenda,
              issuesDiscussed: m.IssuesDiscussed,
              studentsOpinion: m.StudentsOpinion,
              parentsOpinion: m.ParentsOpinion,
              staffOpinion: m.StaffOpinion,
              isParentPresent: Boolean(m.IsParentPresent),
            })),
          })),
        };
      },
    }),

    getUnassignedStudents: tool({
      description:
        "List students in the college who currently have no active mentor assigned.",
      inputSchema: z.object({
        department: z.string().optional().describe("Optional department filter."),
        semester: z.number().int().min(1).max(12).optional().describe("Optional semester filter."),
        limit: z.number().int().min(1).max(25).optional().describe("Max results (default 15, max 25)."),
      }),
      execute: async ({ department, semester, limit }) => {
        const now = new Date();
        const trimmedDept = department?.trim();

        const students = await prisma.students.findMany({
          where: {
            CollegeID: collegeId,
            ...(trimmedDept
              ? { Department: { DepartmentName: { contains: trimmedDept, mode: "insensitive" } } }
              : {}),
            ...(typeof semester === "number" ? { CurrentSem: semester } : {}),
            NOT: {
              StudentMentors: {
                some: activeAssignmentFilter(now),
              },
            },
          },
          take: clampLimit(limit),
          orderBy: { User: { Name: "asc" } },
          select: {
            EnrollmentNo: true,
            Department: { select: { DepartmentName: true } },
            CurrentSem: true,
            User: { select: { Name: true, Email: true, MobileNo: true } },
          },
        });

        return {
          count: students.length,
          students: students.map((s) => ({
            name: s.User.Name,
            enrollmentNo: s.EnrollmentNo,
            department: s.Department?.DepartmentName ?? null,
            semester: s.CurrentSem,
            email: s.User.Email,
            mobileNo: s.User.MobileNo,
          })),
        };
      },
    }),

    searchMentors: tool({
      description:
        "Search mentors in the college and inspect their active mentee workload, department, education, contact info, and feedback.",
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe("Partial match on mentor name, department, or email."),
        department: z.string().optional().describe("Optional department filter."),
        limit: z.number().int().min(1).max(25).optional().describe("Max results (default 15, max 25)."),
      }),
      execute: async ({ query, department, limit }) => {
        const now = new Date();
        const trimmedQuery = query?.trim();
        const trimmedDept = department?.trim();

        const mentors = await prisma.mentors.findMany({
          where: {
            CollegeID: collegeId,
            ...(trimmedDept
              ? { Department: { DepartmentName: { contains: trimmedDept, mode: "insensitive" } } }
              : {}),
            ...(trimmedQuery
              ? {
                  OR: [
                    { User: { Name: { contains: trimmedQuery, mode: "insensitive" } } },
                    { Department: { DepartmentName: { contains: trimmedQuery, mode: "insensitive" } } },
                    { User: { Email: { contains: trimmedQuery, mode: "insensitive" } } },
                  ],
                }
              : {}),
          },
          take: clampLimit(limit),
          orderBy: { User: { Name: "asc" } },
          select: {
            Department: { select: { DepartmentName: true } },
            Education: true,
            Feedback: true,
            User: { select: { Name: true, Email: true, MobileNo: true } },
            StudentMentors: {
              where: activeAssignmentFilter(now),
              select: { StudentMentorID: true },
            },
          },
        });

        return {
          count: mentors.length,
          mentors: mentors.map((m) => ({
            name: m.User.Name,
            department: m.Department?.DepartmentName ?? null,
            education: m.Education,
            email: m.User.Email,
            mobileNo: m.User.MobileNo,
            feedbackScore: m.Feedback,
            activeMenteeCount: m.StudentMentors.length,
          })),
        };
      },
    }),

    getMentoringSessions: tool({
      description:
        "Query mentoring sessions in the college filtered by stress level (LOW, MEDIUM, HIGH), attendance status (PRESENT, ABSENT), learner type (FAST, AVERAGE, ADVANCED), studentName, enrollmentNo, or mentorName.",
      inputSchema: z.object({
        stressLevel: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
        attendanceStatus: z.enum(["PRESENT", "ABSENT"]).optional(),
        learnerType: z.enum(["FAST", "AVERAGE", "ADVANCED"]).optional(),
        studentName: z.string().optional(),
        enrollmentNo: z.string().optional(),
        mentorName: z.string().optional(),
        limit: z.number().int().min(1).max(25).optional(),
      }),
      execute: async ({
        stressLevel,
        attendanceStatus,
        learnerType,
        studentName,
        enrollmentNo,
        mentorName,
        limit,
      }) => {
        const sessions = await prisma.mentoringSessions.findMany({
          where: {
            ...(stressLevel ? { StressLevelID: StressLevelIds[stressLevel] } : {}),
            ...(attendanceStatus
              ? { AttendanceStatusID: AttendanceStatusIds[attendanceStatus] }
              : {}),
            ...(learnerType ? { LearnerTypeID: LearnerTypeIds[learnerType] } : {}),
            StudentMentor: {
              CollegeID: collegeId,
              ...(studentName || enrollmentNo
                ? {
                    Student: {
                      ...(studentName
                        ? { User: { Name: { contains: studentName.trim(), mode: "insensitive" } } }
                        : {}),
                      ...(enrollmentNo
                        ? { EnrollmentNo: { equals: enrollmentNo.trim(), mode: "insensitive" } }
                        : {}),
                    },
                  }
                : {}),
              ...(mentorName
                ? {
                    Mentor: {
                      User: { Name: { contains: mentorName.trim(), mode: "insensitive" } },
                    },
                  }
                : {}),
            },
          },
          take: clampLimit(limit),
          orderBy: [{ DateOfMentoring: "desc" }, { CreatedAt: "desc" }],
          select: {
            DateOfMentoring: true,
            ScheduledMeetingDate: true,
            NextMentoringDate: true,
            AttendanceStatusID: true,
            AbsentRemarks: true,
            StressLevelID: true,
            LearnerTypeID: true,
            MentoringMeetingAgenda: true,
            IssuesDiscussed: true,
            IsParentPresent: true,
            StudentMentor: {
              select: {
                Student: {
                  select: {
                    EnrollmentNo: true,
                    Department: { select: { DepartmentName: true } },
                    CurrentSem: true,
                    User: { select: { Name: true } },
                  },
                },
                Mentor: {
                  select: {
                    Department: { select: { DepartmentName: true } },
                    User: { select: { Name: true } },
                  },
                },
              },
            },
          },
        });

        return {
          count: sessions.length,
          sessions: sessions.map((s) => ({
            dateOfMentoring: formatDate(s.DateOfMentoring),
            scheduledMeetingDate: formatDate(s.ScheduledMeetingDate),
            nextMentoringDate: formatDate(s.NextMentoringDate),
            attendanceStatus: s.AttendanceStatusID
              ? AttendanceStatusCodeById[s.AttendanceStatusID] ?? null
              : null,
            absentRemarks: s.AbsentRemarks,
            stressLevel: s.StressLevelID
              ? StressLevelCodeById[s.StressLevelID] ?? null
              : null,
            learnerType: s.LearnerTypeID
              ? LearnerTypeCodeById[s.LearnerTypeID] ?? null
              : null,
            agenda: s.MentoringMeetingAgenda,
            issuesDiscussed: s.IssuesDiscussed,
            isParentPresent: Boolean(s.IsParentPresent),
            student: {
              name: s.StudentMentor.Student.User.Name,
              enrollmentNo: s.StudentMentor.Student.EnrollmentNo,
              department: s.StudentMentor.Student.Department?.DepartmentName ?? null,
              semester: s.StudentMentor.Student.CurrentSem,
            },
            mentor: {
              name: s.StudentMentor.Mentor.User.Name,
              department: s.StudentMentor.Mentor.Department?.DepartmentName ?? null,
            },
          })),
        };
      },
    }),
  };
}

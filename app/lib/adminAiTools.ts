import { tool } from "ai";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";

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
          prisma.student.count({ where: { CollegeID: collegeId } }),
          prisma.student.count({ where: { CollegeID: collegeId, Status: true } }),
          prisma.mentor.count({ where: { CollegeID: collegeId } }),
          prisma.student.count({
            where: {
              CollegeID: collegeId,
              NOT: { studentmentor: { some: activeFilter } },
            },
          }),
          prisma.studentmentoring.count({
            where: { studentmentor: { CollegeID: collegeId } },
          }),
          prisma.studentmentoring.count({
            where: {
              studentmentor: { CollegeID: collegeId },
              AttendanceStatus: "PRESENT",
            },
          }),
          prisma.studentmentoring.count({
            where: {
              studentmentor: { CollegeID: collegeId },
              AttendanceStatus: "ABSENT",
            },
          }),
          prisma.studentmentoring.count({
            where: {
              studentmentor: { CollegeID: collegeId },
              AttendanceStatus: null,
            },
          }),
          prisma.studentmentoring.count({
            where: {
              studentmentor: { CollegeID: collegeId },
              StressLevel: "HIGH",
            },
          }),
          prisma.studentmentoring.count({
            where: {
              studentmentor: { CollegeID: collegeId },
              StressLevel: "MEDIUM",
            },
          }),
          prisma.studentmentoring.count({
            where: {
              studentmentor: { CollegeID: collegeId },
              StressLevel: "LOW",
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

        const students = await prisma.student.findMany({
          where: {
            CollegeID: collegeId,
            ...(trimmedDept ? { department: { DepartmentName: { contains: trimmedDept, mode: "insensitive" } } } : {}),
            ...(typeof semester === "number" ? { CurrentSem: semester } : {}),
            ...(status === "active" ? { Status: true } : status === "inactive" ? { Status: false } : {}),
            ...(trimmedQuery
              ? {
                  OR: [
                    { StudentName: { contains: trimmedQuery, mode: "insensitive" } },
                    { EnrollmentNo: { contains: trimmedQuery, mode: "insensitive" } },
                    { EmailAddress: { contains: trimmedQuery, mode: "insensitive" } },
                    { department: { DepartmentName: { contains: trimmedQuery, mode: "insensitive" } } },
                  ],
                }
              : {}),
          },
          take: clampLimit(limit),
          orderBy: { StudentName: "asc" },
          select: {
            StudentName: true,
            EnrollmentNo: true,
            department: { select: { DepartmentName: true } },
            CurrentSem: true,
            Status: true,
            EmailAddress: true,
            MobileNo: true,
            studentmentor: {
              where: activeAssignmentFilter(now),
              orderBy: { CreatedAt: "desc" },
              take: 1,
              select: {
                mentor: { select: { MentorName: true, department: { select: { DepartmentName: true } } } },
                studentmentoring: {
                  orderBy: { DateOfMentoring: "desc" },
                  take: 1,
                  select: {
                    DateOfMentoring: true,
                    StressLevel: true,
                    AttendanceStatus: true,
                    LearnerType: true,
                  },
                },
              },
            },
          },
        });

        return {
          count: students.length,
          students: students.map((s) => {
            const activeAssignment = s.studentmentor[0];
            const latestSession = activeAssignment?.studentmentoring[0];
            return {
              name: s.StudentName,
              enrollmentNo: s.EnrollmentNo,
              department: s.department?.DepartmentName ?? null,
              semester: s.CurrentSem,
              isActive: Boolean(s.Status),
              email: s.EmailAddress,
              mobileNo: s.MobileNo,
              currentMentor: activeAssignment
                ? {
                    name: activeAssignment.mentor.MentorName,
                    department: activeAssignment.mentor.department?.DepartmentName ?? null,
                  }
                : null,
              latestSession: latestSession
                ? {
                    date: formatDate(latestSession.DateOfMentoring),
                    stressLevel: latestSession.StressLevel,
                    attendanceStatus: latestSession.AttendanceStatus,
                    learnerType: latestSession.LearnerType,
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

        const student = await prisma.student.findFirst({
          where: {
            CollegeID: collegeId,
            ...(enrollmentNo
              ? { EnrollmentNo: { equals: enrollmentNo.trim(), mode: "insensitive" } }
              : {}),
            ...(studentName
              ? { StudentName: { contains: studentName.trim(), mode: "insensitive" } }
              : {}),
          },
          select: {
            StudentName: true,
            EnrollmentNo: true,
            department: { select: { DepartmentName: true } },
            CurrentSem: true,
            Status: true,
            EmailAddress: true,
            MobileNo: true,
            Description: true,
            studentmentor: {
              orderBy: { FromDate: "desc" },
              select: {
                FromDate: true,
                ToDate: true,
                mentor: {
                  select: {
                    MentorName: true,
                    department: { select: { DepartmentName: true } },
                    EmailAddress: true,
                  },
                },
                studentmentoring: {
                  orderBy: { DateOfMentoring: "desc" },
                  take: 10,
                  select: {
                    DateOfMentoring: true,
                    ScheduledMeetingDate: true,
                    NextMentoringDate: true,
                    AttendanceStatus: true,
                    StressLevel: true,
                    LearnerType: true,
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
          name: student.StudentName,
          enrollmentNo: student.EnrollmentNo,
          department: student.department?.DepartmentName ?? null,
          semester: student.CurrentSem,
          isActive: Boolean(student.Status),
          email: student.EmailAddress,
          mobileNo: student.MobileNo,
          description: student.Description,
          assignments: student.studentmentor.map((a) => ({
            fromDate: formatDate(a.FromDate),
            toDate: formatDate(a.ToDate),
            mentor: {
              name: a.mentor.MentorName,
              department: a.mentor.department?.DepartmentName ?? null,
              email: a.mentor.EmailAddress,
            },
            recentSessions: a.studentmentoring.map((m) => ({
              dateOfMentoring: formatDate(m.DateOfMentoring),
              scheduledMeetingDate: formatDate(m.ScheduledMeetingDate),
              nextMentoringDate: formatDate(m.NextMentoringDate),
              attendanceStatus: m.AttendanceStatus,
              stressLevel: m.StressLevel,
              learnerType: m.LearnerType,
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

        const students = await prisma.student.findMany({
          where: {
            CollegeID: collegeId,
            ...(trimmedDept ? { department: { DepartmentName: { contains: trimmedDept, mode: "insensitive" } } } : {}),
            ...(typeof semester === "number" ? { CurrentSem: semester } : {}),
            NOT: {
              studentmentor: {
                some: activeAssignmentFilter(now),
              },
            },
          },
          take: clampLimit(limit),
          orderBy: { StudentName: "asc" },
          select: {
            StudentName: true,
            EnrollmentNo: true,
            department: { select: { DepartmentName: true } },
            CurrentSem: true,
            EmailAddress: true,
            MobileNo: true,
          },
        });

        return {
          count: students.length,
          students: students.map((s) => ({
            name: s.StudentName,
            enrollmentNo: s.EnrollmentNo,
            department: s.department?.DepartmentName ?? null,
            semester: s.CurrentSem,
            email: s.EmailAddress,
            mobileNo: s.MobileNo,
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

        const mentors = await prisma.mentor.findMany({
          where: {
            CollegeID: collegeId,
            ...(trimmedDept ? { department: { DepartmentName: { contains: trimmedDept, mode: "insensitive" } } } : {}),
            ...(trimmedQuery
              ? {
                  OR: [
                    { MentorName: { contains: trimmedQuery, mode: "insensitive" } },
                    { department: { DepartmentName: { contains: trimmedQuery, mode: "insensitive" } } },
                    { EmailAddress: { contains: trimmedQuery, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          take: clampLimit(limit),
          orderBy: { MentorName: "asc" },
          select: {
            MentorName: true,
            department: { select: { DepartmentName: true } },
            Education: true,
            EmailAddress: true,
            MobileNo: true,
            Feedback: true,
            studentmentor: {
              where: activeAssignmentFilter(now),
              select: { StudentMentorID: true },
            },
          },
        });

        return {
          count: mentors.length,
          mentors: mentors.map((m) => ({
            name: m.MentorName,
            department: m.department?.DepartmentName ?? null,
            education: m.Education,
            email: m.EmailAddress,
            mobileNo: m.MobileNo,
            feedbackScore: m.Feedback,
            activeMenteeCount: m.studentmentor.length,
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
        const sessions = await prisma.studentmentoring.findMany({
          where: {
            ...(stressLevel ? { StressLevel: stressLevel } : {}),
            ...(attendanceStatus ? { AttendanceStatus: attendanceStatus } : {}),
            ...(learnerType ? { LearnerType: learnerType } : {}),
            studentmentor: {
              CollegeID: collegeId,
              ...(studentName || enrollmentNo
                ? {
                    student: {
                      ...(studentName
                        ? { StudentName: { contains: studentName.trim(), mode: "insensitive" } }
                        : {}),
                      ...(enrollmentNo
                        ? { EnrollmentNo: { equals: enrollmentNo.trim(), mode: "insensitive" } }
                        : {}),
                    },
                  }
                : {}),
              ...(mentorName
                ? {
                    mentor: {
                      MentorName: { contains: mentorName.trim(), mode: "insensitive" },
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
            AttendanceStatus: true,
            AbsentRemarks: true,
            StressLevel: true,
            LearnerType: true,
            MentoringMeetingAgenda: true,
            IssuesDiscussed: true,
            IsParentPresent: true,
            studentmentor: {
              select: {
                student: {
                  select: {
                    StudentName: true,
                    EnrollmentNo: true,
                    department: { select: { DepartmentName: true } },
                    CurrentSem: true,
                  },
                },
                mentor: {
                  select: {
                    MentorName: true,
                    department: { select: { DepartmentName: true } },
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
            attendanceStatus: s.AttendanceStatus,
            absentRemarks: s.AbsentRemarks,
            stressLevel: s.StressLevel,
            learnerType: s.LearnerType,
            agenda: s.MentoringMeetingAgenda,
            issuesDiscussed: s.IssuesDiscussed,
            isParentPresent: Boolean(s.IsParentPresent),
            student: {
              name: s.studentmentor.student.StudentName,
              enrollmentNo: s.studentmentor.student.EnrollmentNo,
              department: s.studentmentor.student.department?.DepartmentName ?? null,
              semester: s.studentmentor.student.CurrentSem,
            },
            mentor: {
              name: s.studentmentor.mentor.MentorName,
              department: s.studentmentor.mentor.department?.DepartmentName ?? null,
            },
          })),
        };
      },
    }),
  };
}

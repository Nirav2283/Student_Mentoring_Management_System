import { z } from "zod";
import { SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";

export function createSidSchema(requiredMessage: string, invalidMessage: string, prefix?: string) {
  return z
    .string({ message: requiredMessage })
    .trim()
    .min(1, requiredMessage)
    .refine((val) => isValidSID(val, prefix), invalidMessage);
}

export const DESCRIPTION_MAX_LENGTH = 4000;

/**
 * Normalizes optional string inputs so empty/whitespace-only values become undefined.
 */
export function emptyToUndefined(val: unknown): string | undefined {
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  return trimmed === "" ? undefined : trimmed;
}

/**
 * Extracts first error message per field from a ZodError.
 */
export function getZodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] ? String(issue.path[0]) : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

/**
 * Formats Zod validation issues into a single user-friendly message.
 */
export function formatZodErrorMessage(error: z.ZodError): string {
  return error.issues.map((issue) => issue.message).join("; ");
}

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must not exceed 100 characters")
  .regex(
    /^[a-zA-Z\s.'-]+$/,
    "Name can only contain letters, spaces, dots, hyphens, and apostrophes"
  );

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email address is required")
  .max(255, "Email address must not exceed 255 characters")
  .email("Please enter a valid email address");

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\d{10}$/, "Phone number must be exactly 10 digits (numbers only)");

export const optionalPhoneSchema = z.preprocess(
  emptyToUndefined,
  phoneSchema.optional()
);

export const optionalDescriptionSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .max(
      DESCRIPTION_MAX_LENGTH,
      `Description must not exceed ${DESCRIPTION_MAX_LENGTH} characters`
    )
    .optional()
);

export const departmentSchema = z
  .string()
  .trim()
  .min(1, "Department name is required")
  .min(2, "Department name must be at least 2 characters")
  .max(100, "Department name must not exceed 100 characters")
  .regex(
    /^[a-zA-Z\s&.,()/-]+$/,
    "Department name can only contain letters, spaces, and standard punctuation"
  );

export const departmentSidSchema = createSidSchema(
  "Please select a department",
  "Please select a valid department",
  SchemaCodes.Department
);

export const instituteSidSchema = createSidSchema(
  "Please select an institute / programme",
  "Please select a valid institute / programme",
  SchemaCodes.Institute
);

export const InstituteFormSchema = z.object({
  InstituteName: z
    .string()
    .trim()
    .min(2, "Institute / programme name must be at least 2 characters")
    .max(150, "Institute / programme name must not exceed 150 characters"),
  InstituteCode: z
    .string()
    .trim()
    .min(2, "Institute code must be at least 2 characters")
    .max(20, "Institute code must not exceed 20 characters")
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      "Institute code can only contain letters, numbers, hyphens, and underscores"
    ),
  DegreeName: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .min(2, "Degree / programme level must be at least 2 characters")
      .max(100, "Degree / programme level must not exceed 100 characters")
      .optional()
  ),
  Description: optionalDescriptionSchema,
  IsActive: z.boolean().optional().default(true),
});

export const DepartmentFormSchema = z.object({
  InstituteSID: z.preprocess(emptyToUndefined, instituteSidSchema.optional()),
  DepartmentName: departmentSchema,
  DepartmentCode: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .min(2, "Department code must be at least 2 characters")
      .max(20, "Department code must not exceed 20 characters")
      .regex(
        /^[a-zA-Z0-9_-]+$/,
        "Department code can only contain letters, numbers, hyphens, and underscores"
      )
      .optional()
  ),
  Description: optionalDescriptionSchema,
  IsActive: z.boolean().optional().default(true),
});

export const enrollmentNoSchema = z
  .string()
  .trim()
  .min(3, "Enrollment number must be at least 3 characters")
  .max(50, "Enrollment number must not exceed 50 characters")
  .regex(
    /^[a-zA-Z0-9/_-]+$/,
    "Enrollment number can only contain letters, numbers, hyphens, underscores, or slashes"
  );

export const semesterSchema = z.coerce
  .number({ message: "Current semester must be a valid number" })
  .int("Current semester must be a whole number")
  .min(1, "Current semester must be between 1 and 12")
  .max(12, "Current semester must be between 1 and 12");

export const educationSchema = z
  .string()
  .trim()
  .min(2, "Education must be at least 2 characters")
  .max(200, "Education must not exceed 200 characters");

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must not exceed 128 characters")
  .regex(/[a-zA-Z]/, "Password must contain at least one letter")
  .regex(/\d/, "Password must contain at least one number");

// --- Student Schemas ---
export const StudentFormSchema = z.object({
  StudentName: nameSchema,
  EnrollmentNo: enrollmentNoSchema,
  DepartmentSID: departmentSidSchema,
  CurrentSem: semesterSchema,
  EmailAddress: emailSchema,
  MobileNo: phoneSchema,
  ParentMobileNo: optionalPhoneSchema,
  Description: optionalDescriptionSchema,
});

// --- Mentor Schemas ---
export const MentorFormSchema = z.object({
  MentorName: nameSchema,
  DepartmentSID: departmentSidSchema,
  Education: educationSchema,
  EmailAddress: emailSchema,
  MobileNo: phoneSchema,
  ParentMobileNo: optionalPhoneSchema,
  Description: optionalDescriptionSchema,
});

// --- College Registration & Auth Schemas ---
export const CollegeRegisterSchema = z.object({
  CollegeName: z
    .string()
    .trim()
    .min(3, "College name must be at least 3 characters")
    .max(150, "College name must not exceed 150 characters"),
  CollegeCode: z
    .string()
    .trim()
    .min(2, "Institution code must be at least 2 characters")
    .max(30, "Institution code must not exceed 30 characters")
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      "Institution code can only contain letters, numbers, hyphens, and underscores"
    ),
  Email: emailSchema,
  Phone: phoneSchema,
  Address: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .min(10, "Campus address must be at least 10 characters")
      .max(500, "Campus address must not exceed 500 characters")
      .optional()
  ),
});

export const SetupAdminSchema = z.object({
  Name: nameSchema,
  Email: emailSchema,
  Password: strongPasswordSchema,
  CollegeSID: createSidSchema(
    "Invalid college ID",
    "Invalid college ID",
    SchemaCodes.College
  ),
});

export const LoginSchema = z.object({
  Email: emailSchema,
  Password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password must not exceed 128 characters"),
});

export const ForgotPasswordSchema = z.object({
  email: emailSchema,
});

export const ResetPasswordSchema = z.object({
  token: z.string().trim().min(1, "Invalid or missing reset token"),
  newPassword: strongPasswordSchema,
});

export const ChangePasswordSchema = z
  .object({
    oldPassword: z
      .string()
      .min(1, "Current password is required")
      .max(128, "Password must not exceed 128 characters"),
    newPassword: strongPasswordSchema,
  })
  .refine((data) => data.oldPassword !== data.newPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });

export const AdminProfileSchema = z.object({
  name: nameSchema,
  email: emailSchema,
});

// --- Mentorship & Sessions & Feedback Schemas ---
export const MentorshipAssignmentSchema = z
  .object({
    studentSid: createSidSchema(
      "Valid student is required",
      "Valid student is required",
      SchemaCodes.Student
    ),
    mentorSid: createSidSchema(
      "Valid mentor is required",
      "Valid mentor is required",
      SchemaCodes.Mentor
    ),
    fromDate: z
      .string()
      .trim()
      .min(1, "Start date is required")
      .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid start date"),
    toDate: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid end date")
        .optional()
    ),
    description: optionalDescriptionSchema,
  })
  .refine(
    (data) => {
      if (!data.toDate) return true;
      return new Date(data.toDate) > new Date(data.fromDate);
    },
    {
      message: "End date must be after start date",
      path: ["toDate"],
    }
  );

export const BulkMentorshipAssignmentSchema = z
  .object({
    studentSids: z
      .array(
        createSidSchema(
          "Valid student is required",
          "Valid student is required",
          SchemaCodes.Student
        )
      )
      .min(1, "Please select at least one student")
      .max(200, "You can assign up to 200 students at a time"),
    mentorSid: createSidSchema(
      "Please select a mentor",
      "Please select a valid mentor",
      SchemaCodes.Mentor
    ),
    fromDate: z
      .string()
      .trim()
      .min(1, "Start date is required")
      .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid start date"),
    toDate: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid end date")
        .optional()
    ),
    description: optionalDescriptionSchema,
  })
  .refine(
    (data) => {
      if (!data.toDate) return true;
      return new Date(data.toDate) > new Date(data.fromDate);
    },
    {
      message: "End date must be after start date",
      path: ["toDate"],
    }
  );

export const UpdateMentorshipDatesSchema = z
  .object({
    studentMentorSid: createSidSchema(
      "Valid mentorship ID is required",
      "Valid mentorship ID is required",
      SchemaCodes.StudentMentor
    ),
    fromDate: z
      .string()
      .trim()
      .min(1, "Start date is required")
      .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid start date"),
    toDate: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid end date")
        .optional()
    ),
    description: optionalDescriptionSchema,
  })
  .refine(
    (data) => {
      if (!data.toDate) return true;
      return new Date(data.toDate) > new Date(data.fromDate);
    },
    {
      message: "End date must be after start date",
      path: ["toDate"],
    }
  );

export const MentoringSessionSchema = z
  .object({
    StudentMentorSID: createSidSchema(
      "Please select a student",
      "Please select a valid student",
      SchemaCodes.StudentMentor
    ),
    DateOfMentoring: z
      .string()
      .trim()
      .min(1, "Session date is required")
      .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid session date"),
    ScheduledMeetingDate: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid scheduled date")
        .optional()
    ),
    NextMentoringDate: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid next mentoring date")
        .optional()
    ),
    MentoringMeetingAgenda: z
      .string({ message: "Session agenda is required" })
      .trim()
      .min(1, "Session agenda is required")
      .max(500, "Session agenda must not exceed 500 characters"),
    IssuesDiscussed: optionalDescriptionSchema,
    AttendanceStatus: z.enum(["PRESENT", "ABSENT"], {
      message: "Attendance status must be PRESENT or ABSENT",
    }),
    AbsentRemarks: optionalDescriptionSchema,
    IsParentPresent: z.boolean().default(false),
    ParentName: z.preprocess(emptyToUndefined, nameSchema.optional()),
    ParentsOpinion: optionalDescriptionSchema,
    LearnerType: z.enum(["FAST", "AVERAGE", "ADVANCED"], {
      message: "Learner type must be FAST, AVERAGE, or ADVANCED",
    }),
    Description: z
      .string({ message: "Mentor feedback on progress is required" })
      .trim()
      .min(1, "Mentor feedback on progress is required")
      .max(
        DESCRIPTION_MAX_LENGTH,
        `Description must not exceed ${DESCRIPTION_MAX_LENGTH} characters`
      ),
    StaffOpinion: optionalDescriptionSchema,
    StressLevel: z.enum(["LOW", "MEDIUM", "HIGH"], {
      message: "Stress level must be LOW, MEDIUM, or HIGH",
    }),
    IntakeSID: createSidSchema(
      "Invalid intake ID",
      "Invalid intake ID",
      SchemaCodes.PreMentoringIntake
    )
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.AttendanceStatus === "ABSENT" && !data.AbsentRemarks) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Absent remarks are required when attendance is Absent",
        path: ["AbsentRemarks"],
      });
    }
    if (data.IsParentPresent) {
      if (!data.ParentName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Parent name is required when parent is present",
          path: ["ParentName"],
        });
      }
    }
    if (
      data.NextMentoringDate &&
      new Date(data.NextMentoringDate) < new Date(data.DateOfMentoring)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Next mentoring date cannot be earlier than session date",
        path: ["NextMentoringDate"],
      });
    }
  });

export const StudentFeedbackSchema = z.object({
  sessionSid: createSidSchema(
    "Valid session ID is required",
    "Valid session ID is required",
    SchemaCodes.MentoringSession
  ),
  rating: z
    .number({ message: "Rating must be a number between 1 and 5" })
    .int("Rating must be a whole number")
    .min(1, "Rating must be at least 1")
    .max(5, "Rating must be at most 5"),
  comments: z
    .string()
    .trim()
    .min(5, "Feedback comments must be at least 5 characters")
    .max(
      DESCRIPTION_MAX_LENGTH,
      `Feedback comments must not exceed ${DESCRIPTION_MAX_LENGTH} characters`
    ),
});

import { Prisma } from "@/app/generated/prisma/client";

export interface SafePrismaConflict {
  status: 409;
  message: string;
  field?: string;
}

/**
 * Converts Prisma unique constraint errors (P2002) into safe, user-friendly
 * messages without leaking internal database or server details.
 */
export function getSafePrismaConflict(err: unknown): SafePrismaConflict | null {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") {
    return null;
  }

  const rawTarget = err.meta?.target;
  const targetStr = Array.isArray(rawTarget)
    ? rawTarget.join(" ").toLowerCase()
    : String(rawTarget ?? "").toLowerCase();
  const msgLower = err.message.toLowerCase();

  if (targetStr.includes("email") || msgLower.includes("email")) {
    return {
      status: 409,
      field: "EmailAddress",
      message: "An account with this email address already exists.",
    };
  }

  if (targetStr.includes("enrollmentno") || msgLower.includes("enrollmentno")) {
    return {
      status: 409,
      field: "EnrollmentNo",
      message: "A student with this enrollment number already exists.",
    };
  }

  if (targetStr.includes("collegecode") || msgLower.includes("collegecode")) {
    return {
      status: 409,
      field: "CollegeCode",
      message: "This institution code is already in use.",
    };
  }

  if (targetStr.includes("institutecode") || msgLower.includes("institutecode")) {
    return {
      status: 409,
      field: "InstituteCode",
      message: "An institute / programme with this code already exists in your college.",
    };
  }

  if (
    targetStr.includes("departmentname") ||
    targetStr.includes("uq_department_college_name") ||
    msgLower.includes("uq_department_college_name")
  ) {
    return {
      status: 409,
      field: "DepartmentName",
      message: "A department with this name already exists in this institute / programme.",
    };
  }

  return {
    status: 409,
    message: "A record with these details already exists.",
  };
}

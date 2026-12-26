export type ResourceKind = "institutes" | "departments" | "students" | "mentors";

export type FeatureKey =
  | "aiVoiceCheckIn"
  | "aiFeedbackPolish"
  | "aiWhatsappUpdates"
  | "aiAdminChat"
  | "featCoreMentoring"
  | "featCsvImport"
  | "featMentorMapping"
  | "featAttendance"
  | "featEmailReminders"
  | "featPrintRecords"
  | "featReportsAnalytics";

export interface CollegeEntitlements {
  hasActivePlan: boolean;
  planName: string | null;
  billingCycle: "Monthly" | "Yearly" | null;
  endsAt: string | null;
  limits: {
    maxInstitutes: number;
    maxDepartments: number;
    maxStudents: number;
    maxMentors: number;
  };
  usage: {
    institutes: number;
    departments: number;
    students: number;
    mentors: number;
  };
  features: {
    aiVoiceCheckIn: boolean;
    aiFeedbackPolish: boolean;
    aiWhatsappUpdates: boolean;
    aiAdminChat: boolean;
    featCoreMentoring: boolean;
    featCsvImport: boolean;
    featMentorMapping: boolean;
    featAttendance: boolean;
    featEmailReminders: boolean;
    featPrintRecords: boolean;
    featReportsAnalytics: boolean;
  };
}

export const RESOURCE_LABEL: Record<
  ResourceKind,
  { singular: string; plural: string; limitKey: keyof CollegeEntitlements["limits"] }
> = {
  institutes: {
    singular: "institute",
    plural: "institutes",
    limitKey: "maxInstitutes",
  },
  departments: {
    singular: "department",
    plural: "departments",
    limitKey: "maxDepartments",
  },
  students: {
    singular: "student",
    plural: "students",
    limitKey: "maxStudents",
  },
  mentors: {
    singular: "mentor",
    plural: "mentors",
    limitKey: "maxMentors",
  },
};

export function isUnlimited(limit: number): boolean {
  return limit === -1;
}

export function isLimitReached(current: number, limit: number): boolean {
  if (isUnlimited(limit)) return false;
  return current >= limit;
}

export function getRemainingCapacity(current: number, limit: number): number | null {
  if (isUnlimited(limit)) return null;
  return Math.max(0, limit - current);
}

export function formatLimitLabel(limit: number): string {
  return isUnlimited(limit) ? "Unlimited" : limit.toLocaleString("en-IN");
}

export function buildLimitExceededMessage({
  resource,
  current,
  limit,
  addCount = 1,
  planName,
  hasActivePlan,
}: {
  resource: ResourceKind;
  current: number;
  limit: number;
  addCount?: number;
  planName: string | null;
  hasActivePlan: boolean;
}): string {
  const meta = RESOURCE_LABEL[resource];
  if (!hasActivePlan) {
    return `No active subscription plan found for your college. You cannot add ${addCount > 1 ? `${addCount} ${meta.plural}` : `a ${meta.singular}`} until a plan is active. Please visit Plan & Billing to activate or renew your subscription.`;
  }
  const planText = planName ? `${planName} plan` : "current plan";
  if (addCount > 1) {
    const totalAfter = current + addCount;
    const exceedBy = totalAfter - limit;
    return `Cannot import ${addCount.toLocaleString("en-IN")} ${meta.plural}. Your current count is ${current.toLocaleString("en-IN")} and your ${planText} allows up to ${limit.toLocaleString("en-IN")} ${meta.plural}. Adding these would bring the total to ${totalAfter.toLocaleString("en-IN")} (exceeding limit by ${exceedBy.toLocaleString("en-IN")}). No ${meta.plural} were added.`;
  }
  return `Your ${meta.singular} limit has been reached (${current.toLocaleString("en-IN")} / ${limit.toLocaleString("en-IN")} on your ${planText}). Upgrade your plan to add more ${meta.plural}.`;
}

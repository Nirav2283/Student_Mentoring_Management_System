import { prisma } from "@/app/lib/prisma";
import { syncExpiredSubscriptions } from "@/app/lib/billingServer";
import type { PlanSnapshotData } from "@/app/lib/billingSchema";
import {
  RESOURCE_LABEL,
  buildLimitExceededMessage,
  isUnlimited,
  type CollegeEntitlements,
  type FeatureKey,
  type ResourceKind,
} from "@/app/lib/entitlementTypes";

export type { CollegeEntitlements, FeatureKey, ResourceKind };

function emptyEntitlements(usage: CollegeEntitlements["usage"]): CollegeEntitlements {
  return {
    hasActivePlan: false,
    planName: null,
    billingCycle: null,
    endsAt: null,
    limits: {
      maxInstitutes: 0,
      maxDepartments: 0,
      maxStudents: 0,
      maxMentors: 0,
    },
    usage,
    features: {
      aiVoiceCheckIn: false,
      aiFeedbackPolish: false,
      aiWhatsappUpdates: false,
      aiAdminChat: false,
      featCoreMentoring: false,
      featCsvImport: false,
      featMentorMapping: false,
      featAttendance: false,
      featEmailReminders: false,
      featPrintRecords: false,
      featReportsAnalytics: false,
    },
  };
}

/**
 * Fetches live plan entitlements and current resource usage for a college.
 * Server-only: never import from client components.
 */
export async function getCollegeEntitlements(
  collegeId: number
): Promise<CollegeEntitlements> {
  await syncExpiredSubscriptions(collegeId);
  const now = new Date();

  const [activeTerm, institutes, departments, students, mentors] =
    await Promise.all([
      prisma.subscriptionTerms.findFirst({
        where: {
          CollegeID: collegeId,
          Status: "ACTIVE",
          EndsAt: { gt: now },
        },
        orderBy: [{ EndsAt: "desc" }, { CreatedAt: "desc" }],
        select: {
          EndsAt: true,
          Snapshot: true,
        },
      }),
      prisma.institutes.count({ where: { CollegeID: collegeId } }),
      prisma.departments.count({ where: { CollegeID: collegeId } }),
      prisma.students.count({ where: { CollegeID: collegeId } }),
      prisma.mentors.count({ where: { CollegeID: collegeId } }),
    ]);

  const usage = { institutes, departments, students, mentors };

  if (!activeTerm || !activeTerm.Snapshot) {
    return emptyEntitlements(usage);
  }

  const snap = activeTerm.Snapshot as unknown as Partial<PlanSnapshotData>;

  return {
    hasActivePlan: true,
    planName: snap.planName || "Active Plan",
    billingCycle:
      snap.billingCycle === "Monthly" || snap.billingCycle === "Yearly"
        ? snap.billingCycle
        : null,
    endsAt: activeTerm.EndsAt ? activeTerm.EndsAt.toISOString() : null,
    limits: {
      maxInstitutes: Number(snap.limits?.maxInstitutes ?? 0),
      maxDepartments: Number(snap.limits?.maxDepartments ?? 0),
      maxStudents: Number(snap.limits?.maxStudents ?? 0),
      maxMentors: Number(snap.limits?.maxMentors ?? 0),
    },
    usage,
    features: {
      aiVoiceCheckIn: Boolean(snap.aiFeatures?.aiVoiceCheckIn),
      aiFeedbackPolish: Boolean(snap.aiFeatures?.aiFeedbackPolish),
      aiWhatsappUpdates: Boolean(snap.aiFeatures?.aiWhatsappUpdates),
      aiAdminChat: Boolean(snap.aiFeatures?.aiAdminChat),
      featCoreMentoring: Boolean(snap.mentoraFeatures?.featCoreMentoring),
      featCsvImport: Boolean(snap.mentoraFeatures?.featCsvImport),
      featMentorMapping: Boolean(snap.mentoraFeatures?.featMentorMapping),
      featAttendance: Boolean(snap.mentoraFeatures?.featAttendance),
      featEmailReminders: Boolean(snap.mentoraFeatures?.featEmailReminders),
      featPrintRecords: Boolean(snap.mentoraFeatures?.featPrintRecords),
      featReportsAnalytics: Boolean(snap.mentoraFeatures?.featReportsAnalytics),
    },
  };
}

export async function checkResourceLimit(
  collegeId: number,
  resource: ResourceKind,
  addCount = 1
): Promise<{
  allowed: boolean;
  hasActivePlan: boolean;
  planName: string | null;
  current: number;
  limit: number;
  remaining: number | null;
  message?: string;
}> {
  const ent = await getCollegeEntitlements(collegeId);
  const meta = RESOURCE_LABEL[resource];
  const current = ent.usage[resource];
  const limit = ent.limits[meta.limitKey];

  if (!ent.hasActivePlan) {
    return {
      allowed: false,
      hasActivePlan: false,
      planName: null,
      current,
      limit: 0,
      remaining: 0,
      message: buildLimitExceededMessage({
        resource,
        current,
        limit: 0,
        addCount,
        planName: null,
        hasActivePlan: false,
      }),
    };
  }

  if (isUnlimited(limit)) {
    return {
      allowed: true,
      hasActivePlan: true,
      planName: ent.planName,
      current,
      limit,
      remaining: null,
    };
  }

  const remaining = Math.max(0, limit - current);
  if (current + addCount > limit) {
    return {
      allowed: false,
      hasActivePlan: true,
      planName: ent.planName,
      current,
      limit,
      remaining,
      message: buildLimitExceededMessage({
        resource,
        current,
        limit,
        addCount,
        planName: ent.planName,
        hasActivePlan: true,
      }),
    };
  }

  return {
    allowed: true,
    hasActivePlan: true,
    planName: ent.planName,
    current,
    limit,
    remaining,
  };
}

export async function checkFeatureAccess(
  collegeId: number,
  feature: FeatureKey,
  featureLabel: string
): Promise<{
  allowed: boolean;
  hasActivePlan: boolean;
  planName: string | null;
  message?: string;
}> {
  const ent = await getCollegeEntitlements(collegeId);

  if (!ent.hasActivePlan) {
    return {
      allowed: false,
      hasActivePlan: false,
      planName: null,
      message: `No active subscription plan found. ${featureLabel} requires an active plan.`,
    };
  }

  if (!ent.features[feature]) {
    const planText = ent.planName ? `your ${ent.planName} plan` : "your current plan";
    return {
      allowed: false,
      hasActivePlan: true,
      planName: ent.planName,
      message: `${featureLabel} is not included in ${planText}. Upgrade your plan to unlock this feature.`,
    };
  }

  return {
    allowed: true,
    hasActivePlan: true,
    planName: ent.planName,
  };
}

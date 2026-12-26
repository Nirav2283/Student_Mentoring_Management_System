import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import {
  ActivityStatusIds,
  SchemaCodes,
  generateUniqueSID,
  isValidSID,
} from "@/app/lib/schemaCodes";
import { sendGenericSuperAdminMail } from "@/app/lib/billingServer";
import { escapeEmailHtml } from "@/app/lib/emailTemplate";

const patchCollegeSchema = z.object({
  action: z.enum(["SUSPEND", "CANCEL", "REACTIVATE"]).optional(),
  IsActive: z.boolean().optional(),
  reason: z.string().trim().max(500).optional(),
  sendEmail: z.boolean().optional().default(false),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const { sid: rawSid } = await context.params;
    const collegeSid = rawSid?.trim();
    if (!isValidSID(collegeSid, SchemaCodes.College)) {
      return NextResponse.json(
        { success: false, message: "Invalid college ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.colleges.findUnique({
      where: { CollegeSID: collegeSid },
      select: {
        CollegeID: true,
        CollegeName: true,
        Email: true,
        ActivityStatusID: true,
        SubscriptionStatus: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "College not found" },
        { status: 404 }
      );
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = patchCollegeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid status update payload" },
        { status: 400 }
      );
    }

    const { action, IsActive, reason, sendEmail } = parsed.data;
    const resolvedAction: "SUSPEND" | "CANCEL" | "REACTIVATE" =
      action ||
      (typeof IsActive === "boolean"
        ? IsActive
          ? "REACTIVATE"
          : "SUSPEND"
        : existing.ActivityStatusID === ActivityStatusIds.ACTIVE
          ? "SUSPEND"
          : "REACTIVATE");

    const now = new Date();
    const cleanup90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    const defaultReason =
      resolvedAction === "SUSPEND"
        ? "Suspended by Super Admin due to pending payment."
        : resolvedAction === "CANCEL"
          ? "Subscription cancelled upon request."
          : "Reactivated by Super Admin.";
    const finalReason = reason?.trim() || defaultReason;

    const updated = await prisma.$transaction(async (tx) => {
      let nextData: {
        ActivityStatusID: number;
        SubscriptionStatus: string;
        LifecycleStatus: string;
        CleanupEligibleAt: Date | null;
      };

      if (resolvedAction === "SUSPEND") {
        nextData = {
          ActivityStatusID: ActivityStatusIds.INACTIVE,
          SubscriptionStatus: "SUSPENDED",
          LifecycleStatus: "SUSPENDED",
          CleanupEligibleAt: null,
        };
      } else if (resolvedAction === "CANCEL") {
        nextData = {
          ActivityStatusID: ActivityStatusIds.INACTIVE,
          SubscriptionStatus: "CANCELLED",
          LifecycleStatus: "CANCELLED",
          CleanupEligibleAt: cleanup90Days,
        };
        await tx.subscriptionTerms.updateMany({
          where: { CollegeID: existing.CollegeID, Status: "ACTIVE" },
          data: { Status: "CANCELLED", ClosedAt: now, UpdatedAt: now },
        });
      } else {
        nextData = {
          ActivityStatusID: ActivityStatusIds.ACTIVE,
          SubscriptionStatus: "ACTIVE",
          LifecycleStatus: "ACTIVE",
          CleanupEligibleAt: null,
        };
      }

      const col = await tx.colleges.update({
        where: { CollegeID: existing.CollegeID },
        data: nextData,
        select: {
          CollegeSID: true,
          CollegeName: true,
          CollegeCode: true,
          ActivityStatusID: true,
          SubscriptionStatus: true,
          _count: {
            select: {
              Students: true,
              Mentors: true,
            },
          },
        },
      });

      await tx.subscriptionAuditLogs.create({
        data: {
          AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
          ActorUserID: sessionUser.UserID,
          ActorRole: "SUPER_ADMIN",
          CollegeID: existing.CollegeID,
          Action:
            resolvedAction === "SUSPEND"
              ? "COLLEGE_SUSPENDED"
              : resolvedAction === "CANCEL"
                ? "COLLEGE_CANCELLED"
                : "COLLEGE_REACTIVATED",
          Reason: finalReason,
        },
      });

      return col;
    });

    // Optional email notification to college's official email
    if (sendEmail && existing.Email) {
      const subject =
        resolvedAction === "SUSPEND"
          ? `Action Required: Mentora workspace suspended for ${existing.CollegeName}`
          : resolvedAction === "CANCEL"
            ? `Mentora subscription cancelled for ${existing.CollegeName}`
            : `Your Mentora workspace for ${existing.CollegeName} is active again`;

      const bodyHtml = `
        <p>Dear <strong>${escapeEmailHtml(existing.CollegeName)} Admin</strong>,</p>
        <p>${
          resolvedAction === "SUSPEND"
            ? "Your Mentora workspace has been temporarily suspended. Mentors and students cannot access the portal until the account is reactivated."
            : resolvedAction === "CANCEL"
              ? "Your Mentora subscription has been cancelled. Your institutional data will be retained safely for 90 days in case you wish to export or reactivate."
              : "Great news! Your Mentora workspace has been reactivated. Mentors, students, and admins can now sign in normally."
        }</p>
        <p><strong>Reason:</strong> ${escapeEmailHtml(finalReason)}</p>
        <p>Please contact Mentora support if you have any questions.</p>
      `;

      try {
        await sendGenericSuperAdminMail({
          to: existing.Email,
          subject,
          bodyHtml,
        });
        await prisma.notificationOutbox.create({
          data: {
            OutboxSID: generateUniqueSID(SchemaCodes.NotificationOutbox),
            DedupeKey: generateUniqueSID("DED"),
            CollegeID: existing.CollegeID,
            EventType:
              resolvedAction === "SUSPEND"
                ? "COLLEGE_SUSPENDED"
                : resolvedAction === "CANCEL"
                  ? "COLLEGE_CANCELLED"
                  : "COLLEGE_REACTIVATED",
            RecipientEmail: existing.Email,
            Payload: {
              collegeName: existing.CollegeName,
              subject,
            },
            Status: "SENT",
            SentAt: now,
            UpdatedAt: now,
          },
        });
      } catch (mailErr) {
        console.error("Failed to send college status email:", mailErr);
      }
    }

    revalidatePath("/super-admin/colleges");
    revalidatePath("/super-admin/dashboard");

    const message =
      resolvedAction === "SUSPEND"
        ? `${updated.CollegeName} suspended`
        : resolvedAction === "CANCEL"
          ? `${updated.CollegeName} subscription cancelled`
          : `${updated.CollegeName} reactivated`;

    return NextResponse.json({
      success: true,
      message,
      college: {
        CollegeSID: updated.CollegeSID,
        CollegeName: updated.CollegeName,
        CollegeCode: updated.CollegeCode,
        IsActive: updated.ActivityStatusID === ActivityStatusIds.ACTIVE,
        SubscriptionStatus: updated.SubscriptionStatus,
        studentCount: updated._count.Students,
        mentorCount: updated._count.Mentors,
      },
    });
  } catch (error) {
    console.error("Error updating college status:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update college status" },
      { status: 500 }
    );
  }
}

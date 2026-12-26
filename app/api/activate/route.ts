import crypto from "crypto";
import bcrypt from "bcrypt";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import {
  AccountStatusIds,
  ActivityStatusIds,
  generateUniqueSID,
  hashToken,
  RoleIds,
  SchemaCodes,
} from "@/app/lib/schemaCodes";
import {
  completeActivationSchema,
  type PlanSnapshotData,
} from "@/app/lib/billingSchema";
import { applyPaidOrderToExistingCollege } from "@/app/lib/billingServer";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token")?.trim();
    if (!token) {
      return NextResponse.json({ error: "Activation token is missing" }, { status: 400 });
    }

    const tokenHash = hashToken(token);
    const invite = await prisma.ownerActivationInvites.findUnique({
      where: { TokenHash: tokenHash },
      include: {
        BillingOrders: {
          include: {
            Colleges: {
              select: {
                CollegeSID: true,
                CollegeName: true,
                CollegeCode: true,
                Email: true,
                Phone: true,
                Address: true,
              },
            },
          },
        },
      },
    });

    if (!invite) {
      return NextResponse.json({ error: "Invalid activation link" }, { status: 404 });
    }
    if (invite.RevokedAt) {
      return NextResponse.json(
        { error: "This activation link has been superseded by a newer invite." },
        { status: 410 }
      );
    }
    if (invite.ConsumedAt) {
      return NextResponse.json(
        { error: "This activation link has already been used. Please sign in." },
        { status: 410 }
      );
    }
    if (new Date(invite.ExpiresAt) < new Date()) {
      return NextResponse.json(
        { error: "This activation link has expired. Please request a new one." },
        { status: 410 }
      );
    }

    const order = invite.BillingOrders;
    const isExistingCollege = Boolean(order.CollegeID);
    return NextResponse.json({
      isExistingCollege,
      invite: {
        recipientEmail: invite.RecipientEmailNormalized,
        expiresAt: invite.ExpiresAt,
      },
      order: {
        orderSid: order.OrderSID,
        invoiceNumber: order.InvoiceNumber,
        buyerName: order.BuyerName,
        buyerInstitution: order.Colleges?.CollegeName || order.BuyerInstitution,
        buyerPhone: order.Colleges?.Phone || order.BuyerPhone || "",
        address: order.Colleges?.Address || "",
        collegeCode: order.Colleges?.CollegeCode || "",
        amountInr: Math.round(order.AmountDueMinor / 100),
        termStartsAt: order.TermStartsAt,
        termEndsAt: order.TermEndsAt,
        appliedAt: order.AppliedAt,
        planSnapshot: order.PlanSnapshot,
      },
    });
  } catch (error) {
    console.error("Failed to validate activation token:", error);
    return NextResponse.json(
      { error: "Failed to verify activation link" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const rawToken = typeof body?.token === "string" ? body.token.trim() : "";

    if (!rawToken) {
      return NextResponse.json(
        { error: "Activation token is missing" },
        { status: 400 }
      );
    }

    const tokenHash = hashToken(rawToken);
    const invite = await prisma.ownerActivationInvites.findUnique({
      where: { TokenHash: tokenHash },
      include: {
        BillingOrders: {
          include: { Colleges: true },
        },
      },
    });

    if (!invite || invite.RevokedAt || invite.ConsumedAt || new Date(invite.ExpiresAt) < new Date()) {
      return NextResponse.json(
        { error: "This activation link is invalid or expired." },
        { status: 400 }
      );
    }

    const order = invite.BillingOrders;

    // EXISTING COLLEGE: Reactivate / switch plan without creating a new admin account!
    if (order.CollegeID) {
      const now = new Date();
      await prisma.$transaction(async (tx) => {
        await applyPaidOrderToExistingCollege({
          tx,
          order: {
            OrderID: order.OrderID,
            CollegeID: order.CollegeID as number,
            InvoiceNumber: order.InvoiceNumber,
            PlanSnapshot: order.PlanSnapshot,
            TermStartsAt: order.TermStartsAt,
            TermEndsAt: order.TermEndsAt,
            AppliedAt: order.AppliedAt,
          },
          actorUserId: invite.CreatedByUserID,
          now,
        });

        await tx.ownerActivationInvites.update({
          where: { InviteID: invite.InviteID },
          data: { ConsumedAt: now },
        });
      });

      return NextResponse.json({
        success: true,
        isExistingCollege: true,
        redirectTo: "/login",
      });
    }

    // NEW COLLEGE: Full onboarding form
    const parsed = completeActivationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please check your form details" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalizedEmail = data.officialEmail.toLowerCase();
    const normalizedCode = data.collegeCode.toUpperCase();

    const existingCode = await prisma.colleges.findUnique({
      where: { CollegeCode: normalizedCode },
    });
    if (existingCode) {
      return NextResponse.json(
        { error: `College code "${normalizedCode}" is already taken. Please choose another.` },
        { status: 409 }
      );
    }

    const existingUser = await prisma.users.findUnique({
      where: { Email: normalizedEmail },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const now = new Date();
    const termStartsAt = order.TermStartsAt || now;
    const termEndsAt =
      order.TermEndsAt || new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    const snap = order.PlanSnapshot as unknown as PlanSnapshotData;

    const sessionToken = crypto.randomUUID();

    await prisma.$transaction(async (tx) => {
      let collegeId = order.CollegeID;

      if (collegeId) {
        await tx.colleges.update({
          where: { CollegeID: collegeId },
          data: {
            CollegeName: data.collegeName,
            Email: normalizedEmail,
            OfficialEmailNormalized: normalizedEmail,
            Phone: data.phone,
            Address: data.address,
            SubscriptionStatus: "ACTIVE",
            LifecycleStatus: "ACTIVE",
            SubscriptionEndsAt: termEndsAt,
          },
        });
      } else {
        const createdCollege = await tx.colleges.create({
          data: {
            CollegeSID: generateUniqueSID(SchemaCodes.College),
            CollegeName: data.collegeName,
            CollegeCode: normalizedCode,
            Email: normalizedEmail,
            OfficialEmailNormalized: normalizedEmail,
            Phone: data.phone,
            Address: data.address,
            ActivityStatusID: ActivityStatusIds.ACTIVE,
            SubscriptionStatus: "ACTIVE",
            LifecycleStatus: "ACTIVE",
            SubscriptionEndsAt: termEndsAt,
          },
        });
        collegeId = createdCollege.CollegeID;
      }

      const user = await tx.users.create({
        data: {
          UserSID: generateUniqueSID(SchemaCodes.User),
          CollegeID: collegeId,
          Name: data.adminName,
          Email: normalizedEmail,
          MobileNo: data.phone,
          RoleID: RoleIds.ADMIN,
          AccountStatusID: AccountStatusIds.ACTIVE,
          EmailVerified: 1,
        },
      });

      await tx.userPasswords.create({
        data: {
          UserPasswordSID: generateUniqueSID(SchemaCodes.UserPassword),
          UserID: user.UserID,
          PasswordHash: passwordHash,
        },
      });

      await tx.colleges.update({
        where: { CollegeID: collegeId },
        data: { OwnerUserID: user.UserID },
      });

      // Supersede any older active subscription terms
      await tx.subscriptionTerms.updateMany({
        where: { CollegeID: collegeId, Status: "ACTIVE" },
        data: { Status: "SUPERSEDED", ClosedAt: now, UpdatedAt: now },
      });

      await tx.subscriptionTerms.create({
        data: {
          TermSID: generateUniqueSID(SchemaCodes.SubscriptionTerm),
          CollegeID: collegeId,
          PlanCode: snap?.planSid || "STANDARD",
          Snapshot: order.PlanSnapshot as object,
          Status: "ACTIVE",
          StartsAt: termStartsAt,
          EndsAt: termEndsAt,
          SourceOrderID: order.OrderID,
          ActivatedAt: now,
          UpdatedAt: now,
        },
      });

      await tx.ownerActivationInvites.update({
        where: { InviteID: invite.InviteID },
        data: { ConsumedAt: now },
      });

      await tx.billingOrders.update({
        where: { OrderID: order.OrderID },
        data: {
          CollegeID: collegeId,
          AppliedAt: now,
          UpdatedAt: now,
        },
      });

      await tx.subscriptionAuditLogs.create({
        data: {
          AuditSID: generateUniqueSID(SchemaCodes.SubscriptionAuditLog),
          ActorUserID: user.UserID,
          ActorRole: "ADMIN",
          CollegeID: collegeId,
          OrderID: order.OrderID,
          Action: "COLLEGE_ONBOARDING_ACTIVATED",
          Reason: `${data.collegeName} activated ${snap?.planName || "Paid"} plan`,
        },
      });

      await tx.userSessions.create({
        data: {
          SessionSID: generateUniqueSID(SchemaCodes.UserSession),
          TokenHash: hashToken(sessionToken),
          UserID: user.UserID,
          ExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        },
      });
    });

    (await cookies()).set("session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return NextResponse.json({ success: true, redirectTo: "/admin/dashboard" });
  } catch (error) {
    console.error("Failed to complete college activation:", error);
    return NextResponse.json(
      { error: "Failed to activate college account. Please try again." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { isValidSID, SchemaCodes } from "@/app/lib/schemaCodes";
import {
  mapPlanRowToDTO,
  planInputSchema,
  planInputToDbFlags,
} from "@/app/lib/planSchema";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sid } = await params;
    if (!isValidSID(sid, SchemaCodes.Plan)) {
      return NextResponse.json({ error: "Invalid plan identifier" }, { status: 400 });
    }

    const existing = await prisma.subscriptionPlans.findUnique({
      where: { PlanSID: sid },
      select: { PlanID: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = planInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid plan payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const row = await prisma.subscriptionPlans.update({
      where: { PlanSID: sid },
      data: {
        Name: data.name,
        BestFor: data.bestFor,
        PriceLabel: data.priceLabel,
        YearlyPrice: data.yearlyPrice?.trim() || null,
        OriginalPrice: data.originalPrice?.trim() || null,
        BillingPeriod: data.billingPeriod,
        DisplayOrder: data.displayOrder,
        CtaType: data.ctaType,
        MaxInstitutes: data.maxInstitutes,
        MaxDepartments: data.maxDepartments,
        MaxStudents: data.maxStudents,
        MaxMentors: data.maxMentors,
        ...planInputToDbFlags(data),
        TrialFeatures: data.trialFeatures?.trim() || null,
      },
    });

    revalidatePath("/");
    revalidatePath("/super-admin/subscriptions");

    return NextResponse.json({ plan: mapPlanRowToDTO(row) });
  } catch (error) {
    console.error("Failed to update subscription plan:", error);
    return NextResponse.json(
      { error: "Failed to update subscription plan" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sid } = await params;
    if (!isValidSID(sid, SchemaCodes.Plan)) {
      return NextResponse.json({ error: "Invalid plan identifier" }, { status: 400 });
    }

    const existing = await prisma.subscriptionPlans.findUnique({
      where: { PlanSID: sid },
      select: { PlanID: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    }

    await prisma.subscriptionPlans.delete({
      where: { PlanSID: sid },
    });

    revalidatePath("/");
    revalidatePath("/super-admin/subscriptions");

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Failed to delete subscription plan:", error);
    return NextResponse.json(
      { error: "Failed to delete subscription plan" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { generateUniqueSID, SchemaCodes } from "@/app/lib/schemaCodes";
import {
  mapPlanRowToDTO,
  planInputSchema,
  planInputToDbFlags,
} from "@/app/lib/planSchema";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await prisma.subscriptionPlans.findMany({
      orderBy: [{ DisplayOrder: "asc" }, { PlanID: "asc" }],
    });

    return NextResponse.json({ plans: rows.map(mapPlanRowToDTO) });
  } catch (error) {
    console.error("Failed to fetch subscription plans:", error);
    return NextResponse.json(
      { error: "Failed to load subscription plans" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    const row = await prisma.subscriptionPlans.create({
      data: {
        PlanSID: generateUniqueSID(SchemaCodes.Plan),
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

    return NextResponse.json({ plan: mapPlanRowToDTO(row) }, { status: 201 });
  } catch (error) {
    console.error("Failed to create subscription plan:", error);
    return NextResponse.json(
      { error: "Failed to create subscription plan" },
      { status: 500 }
    );
  }
}

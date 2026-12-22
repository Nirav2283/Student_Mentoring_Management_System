// app/page.tsx
import { prisma } from "@/app/lib/prisma";
import { mapPlanRowToDTO, type SubscriptionPlanDTO } from "@/app/lib/planSchema";
import LandingPageClient from "./LandingPageClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  let plans: SubscriptionPlanDTO[] = [];

  try {
    const rows = await prisma.subscriptionPlans.findMany({
      where: { IsPublished: 1 },
      orderBy: [{ DisplayOrder: "asc" }, { PlanID: "asc" }],
    });

    plans = rows.map(mapPlanRowToDTO);
  } catch (error) {
    console.error("Failed to fetch published landing plans:", error);
  }

  return <LandingPageClient plans={plans} />;
}

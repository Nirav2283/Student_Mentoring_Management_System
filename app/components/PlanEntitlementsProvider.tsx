"use client";

import React, { createContext, useContext } from "react";
import type { CollegeEntitlements } from "@/app/lib/entitlementTypes";

const PlanEntitlementsContext = createContext<CollegeEntitlements | null>(null);

export function PlanEntitlementsProvider({
  entitlements,
  children,
}: {
  entitlements: CollegeEntitlements;
  children: React.ReactNode;
}) {
  return (
    <PlanEntitlementsContext.Provider value={entitlements}>
      {children}
    </PlanEntitlementsContext.Provider>
  );
}

export function usePlanEntitlements(): CollegeEntitlements | null {
  return useContext(PlanEntitlementsContext);
}

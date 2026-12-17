import React from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { ActivityStatusIds } from "@/app/lib/schemaCodes";
import InstitutesClient from "./InstitutesClient";

export default async function InstitutesPage() {
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") {
    redirect("/login");
  }

  const rawInstitutes = await prisma.institutes.findMany({
    where: { CollegeID: user.CollegeID },
    orderBy: [{ InstituteCode: "asc" }, { InstituteName: "asc" }],
    select: {
      InstituteSID: true,
      InstituteName: true,
      InstituteCode: true,
      DegreeName: true,
      Description: true,
      ActivityStatusID: true,
      _count: {
        select: {
          Departments: true,
        },
      },
    },
  });

  const institutes = rawInstitutes.map((ins) => ({
    InstituteSID: ins.InstituteSID,
    InstituteName: ins.InstituteName,
    InstituteCode: ins.InstituteCode,
    DegreeName: ins.DegreeName,
    Description: ins.Description,
    IsActive: ins.ActivityStatusID === ActivityStatusIds.ACTIVE,
    departmentCount: ins._count.Departments,
  }));

  return <InstitutesClient initialInstitutes={institutes} />;
}

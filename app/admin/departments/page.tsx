import React from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import DepartmentsClient from "./DepartmentsClient";

export default async function DepartmentsPage() {
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") {
    redirect("/login");
  }

  const [rawDepartments, rawInstitutes] = await Promise.all([
    prisma.departments.findMany({
      where: { CollegeID: user.CollegeID },
      orderBy: { DepartmentName: "asc" },
      select: {
        DepartmentSID: true,
        DepartmentName: true,
        DepartmentCode: true,
        Description: true,
        ActivityStatusID: true,
        Institute: {
          select: {
            InstituteSID: true,
            InstituteName: true,
            InstituteCode: true,
            DegreeName: true,
          },
        },
        _count: {
          select: {
            Students: true,
            Mentors: true,
          },
        },
      },
    }),
    prisma.institutes.findMany({
      where: { CollegeID: user.CollegeID, ActivityStatusID: 1 },
      orderBy: [{ InstituteCode: "asc" }, { InstituteName: "asc" }],
      select: {
        InstituteSID: true,
        InstituteName: true,
        InstituteCode: true,
        DegreeName: true,
      },
    }),
  ]);

  const departments = rawDepartments.map((d) => ({
    DepartmentSID: d.DepartmentSID,
    DepartmentName: d.DepartmentName,
    DepartmentCode: d.DepartmentCode,
    Description: d.Description,
    IsActive: d.ActivityStatusID === 1,
    Institute: d.Institute
      ? {
          InstituteSID: d.Institute.InstituteSID,
          InstituteName: d.Institute.InstituteName,
          InstituteCode: d.Institute.InstituteCode,
          DegreeName: d.Institute.DegreeName,
        }
      : null,
    _count: {
      student: d._count.Students,
      mentor: d._count.Mentors,
    },
  }));

  return (
    <DepartmentsClient
      initialDepartments={departments}
      institutes={rawInstitutes}
    />
  );
}

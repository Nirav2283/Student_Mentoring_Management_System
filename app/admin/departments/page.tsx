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

  const rawDepartments = await prisma.departments.findMany({
    where: { CollegeID: user.CollegeID },
    orderBy: { DepartmentName: "asc" },
    select: {
      DepartmentSID: true,
      DepartmentName: true,
      DepartmentCode: true,
      Description: true,
      ActivityStatusID: true,
      _count: {
        select: {
          Students: true,
          Mentors: true,
        },
      },
    },
  });

  const departments = rawDepartments.map((d) => ({
    DepartmentSID: d.DepartmentSID,
    DepartmentName: d.DepartmentName,
    DepartmentCode: d.DepartmentCode,
    Description: d.Description,
    IsActive: d.ActivityStatusID === 1,
    _count: {
      student: d._count.Students,
      mentor: d._count.Mentors,
    },
  }));

  return <DepartmentsClient initialDepartments={departments} />;
}

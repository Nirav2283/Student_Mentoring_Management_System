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

  const departments = await prisma.department.findMany({
    where: { CollegeID: user.CollegeID },
    orderBy: { DepartmentName: "asc" },
    include: {
      _count: {
        select: {
          student: true,
          mentor: true,
        },
      },
    },
  });

  return <DepartmentsClient initialDepartments={departments} />;
}

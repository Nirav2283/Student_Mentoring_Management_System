import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import CsvImportClient from "@/app/components/CsvImportClient";

export default async function ImportStudentsPage() {
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") {
    redirect("/login");
  }

  return (
    <CsvImportClient
      mode="student"
      backHref="/admin/students"
      backLabel="Back to Student Directory"
    />
  );
}

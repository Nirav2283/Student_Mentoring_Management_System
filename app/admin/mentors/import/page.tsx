import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import CsvImportClient from "@/app/components/CsvImportClient";

export default async function ImportMentorsPage() {
  const user = await getSessionUser();
  if (!user || user.Role !== "ADMIN") {
    redirect("/login");
  }

  return (
    <CsvImportClient
      mode="mentor"
      backHref="/admin/mentors"
      backLabel="Back to Mentor Directory"
    />
  );
}

import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/lib/auth";
import { createSignedProfileImageUrl } from "@/app/lib/supabaseStorage";
import { SuperAdminLayoutClient } from "./SuperAdminLayoutClient";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getSessionUser();

  if (!sessionUser) {
    redirect("/login");
  }

  if (sessionUser.Role !== "SUPER_ADMIN") {
    if (sessionUser.Role === "ADMIN") redirect("/admin/dashboard");
    if (sessionUser.Role === "MENTOR") redirect("/mentor/dashboard");
    if (sessionUser.Role === "STUDENT") redirect("/student/dashboard");
    redirect("/login");
  }

  const profileImageUrl = await createSignedProfileImageUrl(
    sessionUser.ProfileImagePath
  );

  return (
    <SuperAdminLayoutClient
      user={{
        name: sessionUser.Name,
        email: sessionUser.Email,
        profileImageUrl,
      }}
    >
      {children}
    </SuperAdminLayoutClient>
  );
}

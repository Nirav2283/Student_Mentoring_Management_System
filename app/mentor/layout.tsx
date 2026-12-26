import { getSessionUser, isCollegeAccessBlocked } from "@/app/lib/auth";
import { getCollegeEntitlements } from "@/app/lib/planEntitlements";
import { createSignedProfileImageUrl } from "@/app/lib/supabaseStorage";
import { redirect } from "next/navigation";
import MentorLayoutClient from "./MentorLayoutClient";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getSessionUser();

  if (!sessionUser) {
    redirect("/login");
  }

  if (sessionUser.Role !== "MENTOR") {
    if (sessionUser.Role === "ADMIN") {
      redirect("/admin/dashboard");
    } else if (sessionUser.Role === "STUDENT") {
      redirect("/student/dashboard");
    } else {
      redirect("/login");
    }
  }

  if (isCollegeAccessBlocked(sessionUser.college)) {
    redirect("/workspace-suspended");
  }

  const [entitlements, profileImageUrl] = await Promise.all([
    getCollegeEntitlements(sessionUser.CollegeID),
    createSignedProfileImageUrl(sessionUser.ProfileImagePath),
  ]);

  const user = {
    name: sessionUser.Name,
    email: sessionUser.Email,
    role: sessionUser.Role,
    collegeName: sessionUser.college?.CollegeName || "Unknown College",
    profileImageUrl,
  };

  return (
    <MentorLayoutClient user={user} entitlements={entitlements}>
      {children}
    </MentorLayoutClient>
  );
}
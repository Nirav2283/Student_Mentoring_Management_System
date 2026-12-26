import { getSessionUser, isCollegeAccessBlocked } from "@/app/lib/auth";
import { getCollegeEntitlements } from "@/app/lib/planEntitlements";
import { prisma } from "@/app/lib/prisma";
import { createSignedProfileImageUrl } from "@/app/lib/supabaseStorage";
import { redirect } from "next/navigation";
import AdminLayoutClient from "./AdminLayoutClient";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getSessionUser();

  if (!sessionUser) {
    redirect("/login");
  }

  if (sessionUser.Role !== "ADMIN") {
    if (sessionUser.Role === "STUDENT") {
      redirect("/student/dashboard");
    } else if (sessionUser.Role === "MENTOR") {
      redirect("/mentor/dashboard");
    } else {
      redirect("/login");
    }
  }

  const [entitlements, freshCollege, profileImageUrl] = await Promise.all([
    getCollegeEntitlements(sessionUser.CollegeID),
    prisma.colleges.findUnique({
      where: { CollegeID: sessionUser.CollegeID },
      select: {
        CollegeName: true,
        ActivityStatusID: true,
        SubscriptionStatus: true,
        SubscriptionEndsAt: true,
      },
    }),
    createSignedProfileImageUrl(sessionUser.ProfileImagePath),
  ]);

  const user = {
    name: sessionUser.Name,
    email: sessionUser.Email,
    collegeName: freshCollege?.CollegeName || sessionUser.college?.CollegeName || "Unknown College",
    subscriptionStatus: freshCollege?.SubscriptionStatus || sessionUser.college?.SubscriptionStatus || "ACTIVE",
    isSuspended: isCollegeAccessBlocked(freshCollege || sessionUser.college),
    profileImageUrl,
  };

  return (
    <AdminLayoutClient user={user} entitlements={entitlements}>
      {children}
    </AdminLayoutClient>
  );
}

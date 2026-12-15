"use server";

import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { revalidatePath } from "next/cache";
import { SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";

export async function deleteMentorAction(sid: string) {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "ADMIN") {
    return { success: false, error: "Unauthorized" };
  }

  const mentorSid = sid?.trim();
  if (!isValidSID(mentorSid, SchemaCodes.Mentor)) {
    return { success: false, error: "Invalid ID" };
  }

  try {
    const mentor = await prisma.mentors.findFirst({
      where: { MentorSID: mentorSid, CollegeID: sessionUser.CollegeID },
      select: { UserID: true },
    });

    if (!mentor) return { success: false, error: "Mentor not found" };

    await prisma.users.delete({
      where: { UserID: mentor.UserID },
    });

    revalidatePath("/admin/mentors");
    revalidatePath("/admin/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Failed to delete mentor:", error);
    return { success: false, error: "Internal server error" };
  }
}

"use server";

import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { revalidatePath } from "next/cache";

export async function deleteMentorAction(id: number) {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.Role !== "ADMIN") {
    return { success: false, error: "Unauthorized" };
  }

  const mentorId = Number(id);
  if (!Number.isInteger(mentorId) || mentorId <= 0) {
    return { success: false, error: "Invalid ID" };
  }

  try {
    const mentor = await prisma.mentor.findFirst({
      where: { MentorID: mentorId, CollegeID: sessionUser.CollegeID },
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

import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { createSignedProfileImageUrl } from "@/app/lib/supabaseStorage";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  if (user.Role !== "ADMIN") {
    return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const mentorId = Number(searchParams.get("id"));

  if (!Number.isInteger(mentorId) || mentorId <= 0) {
    return NextResponse.json({ success: false, message: "Valid ID is required" }, { status: 400 });
  }

  try {
    const mentor = await prisma.mentor.findFirst({
      where: { MentorID: mentorId, CollegeID: user.CollegeID },
      include: {
        users: {
          select: { ProfileImagePath: true },
        },
      },
    });

    if (!mentor) {
      return NextResponse.json({ success: false, message: "Mentor not found" }, { status: 404 });
    }

    const profileImageUrl = await createSignedProfileImageUrl(
      mentor.users?.ProfileImagePath
    );

    return NextResponse.json({ success: true, mentor, profileImageUrl });
  } catch (err) {
    console.error("Error fetching mentor details:", err);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}

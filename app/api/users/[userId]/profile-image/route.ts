import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";
import {
  PROFILE_IMAGES_BUCKET,
  buildProfileImagePath,
  createSignedProfileImageUrl,
  getSupabaseAdminClient,
  isSupabaseStorageConfigured,
} from "@/app/lib/supabaseStorage";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

function revalidateProfilePaths() {
  revalidatePath("/admin/students");
  revalidatePath("/admin/mentors");
  revalidatePath("/admin/mentors/assignmentor");
  revalidatePath("/admin/dashboard");
  revalidatePath("/mentor/students");
  revalidatePath("/mentor/dashboard");
  revalidatePath("/student/dashboard");
  revalidatePath("/student/profile");
}

export async function POST(
  req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "Only administrators can manage profile photos." },
        { status: 403 }
      );
    }

    if (!isSupabaseStorageConfigured()) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Supabase Storage is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.",
        },
        { status: 500 }
      );
    }

    const { userId: rawUserSid } = await context.params;
    const targetUserSid = rawUserSid?.trim();
    if (!isValidSID(targetUserSid, SchemaCodes.User)) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.users.findFirst({
      where: {
        UserSID: targetUserSid,
        CollegeID: sessionUser.CollegeID,
      },
      select: {
        UserID: true,
        UserSID: true,
        College: { select: { CollegeSID: true } },
        ProfileImagePath: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        { success: false, message: "User not found in your college." },
        { status: 404 }
      );
    }

    const formData = await req.formData().catch(() => null);
    const file = formData?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "Please select an image file to upload." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid file type. Only JPEG, PNG, and WebP images are allowed.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "Image must be smaller than 5 MB.",
        },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    let outputBuffer: Buffer = inputBuffer;
    let outputContentType = file.type.toLowerCase() === "image/webp" ? "image/webp" : file.type.toLowerCase();

    try {
      const sharpMod = await import("sharp");
      const sharpFn = sharpMod.default;
      outputBuffer = await sharpFn(inputBuffer)
        .rotate()
        .resize(512, 512, { fit: "cover" })
        .webp({ quality: 82 })
        .toBuffer();
      outputContentType = "image/webp";
    } catch (sharpErr) {
      console.warn("Sharp unavailable in runtime; using client-cropped image:", sharpErr);
    }

    const newPath = buildProfileImagePath(
      targetUser.College?.CollegeSID || "platform",
      targetUser.UserSID
    );
    const supabase = getSupabaseAdminClient();

    // Always upload the new image before deleting the previous one
    const { error: uploadError } = await supabase.storage
      .from(PROFILE_IMAGES_BUCKET)
      .upload(newPath, outputBuffer, {
        contentType: outputContentType,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase storage upload error:", uploadError);
      return NextResponse.json(
        {
          success: false,
          message: `Failed to upload image to storage: ${uploadError.message}`,
        },
        { status: 500 }
      );
    }

    const previousPath = targetUser.ProfileImagePath;
    try {
      await prisma.users.update({
        where: { UserID: targetUser.UserID },
        data: {
          ProfileImagePath: newPath,
          ProfileImageUpdatedAt: new Date(),
        },
      });
    } catch (dbErr) {
      // Roll back newly uploaded object if DB update fails
      await supabase.storage.from(PROFILE_IMAGES_BUCKET).remove([newPath]);
      throw dbErr;
    }

    if (previousPath && previousPath !== newPath) {
      await supabase.storage
        .from(PROFILE_IMAGES_BUCKET)
        .remove([previousPath])
        .catch(() => null);
    }

    const signedUrl = await createSignedProfileImageUrl(newPath);
    revalidateProfilePaths();

    return NextResponse.json({
      success: true,
      profileImagePath: newPath,
      signedUrl,
    });
  } catch (err) {
    console.error("Profile image upload error:", err);
    return NextResponse.json(
      { success: false, message: "Unable to process profile image." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "Only administrators can remove profile photos." },
        { status: 403 }
      );
    }

    const { userId: rawUserSid } = await context.params;
    const targetUserSid = rawUserSid?.trim();
    if (!isValidSID(targetUserSid, SchemaCodes.User)) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.users.findFirst({
      where: {
        UserSID: targetUserSid,
        CollegeID: sessionUser.CollegeID,
      },
      select: {
        UserID: true,
        ProfileImagePath: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        { success: false, message: "User not found in your college." },
        { status: 404 }
      );
    }

    const previousPath = targetUser.ProfileImagePath;
    await prisma.users.update({
      where: { UserID: targetUser.UserID },
      data: {
        ProfileImagePath: null,
        ProfileImageUpdatedAt: new Date(),
      },
    });

    if (previousPath && isSupabaseStorageConfigured()) {
      const supabase = getSupabaseAdminClient();
      await supabase.storage
        .from(PROFILE_IMAGES_BUCKET)
        .remove([previousPath])
        .catch(() => null);
    }

    revalidateProfilePaths();

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Profile image delete error:", err);
    return NextResponse.json(
      { success: false, message: "Unable to remove profile image." },
      { status: 500 }
    );
  }
}

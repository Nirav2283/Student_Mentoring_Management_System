import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { SchemaCodes, isValidSID } from "@/app/lib/schemaCodes";

const statusSchema = z.object({
  Status: z.enum(["NEW", "CONTACTED", "CLOSED"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const { sid: rawSid } = await context.params;
    const inquirySid = rawSid?.trim();
    if (!isValidSID(inquirySid, SchemaCodes.DemoInquiry)) {
      return NextResponse.json(
        { success: false, message: "Invalid inquiry ID" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid status value" },
        { status: 400 }
      );
    }

    const existing = await prisma.demoInquiries.findUnique({
      where: { DemoInquirySID: inquirySid },
      select: { DemoInquiryID: true },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Demo inquiry not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.demoInquiries.update({
      where: { DemoInquiryID: existing.DemoInquiryID },
      data: { Status: parsed.data.Status },
      select: {
        DemoInquirySID: true,
        Name: true,
        Role: true,
        Institution: true,
        Email: true,
        MobileNo: true,
        Message: true,
        Status: true,
        CreatedAt: true,
      },
    });

    revalidatePath("/super-admin/demo-inquiries");

    return NextResponse.json({
      success: true,
      message: `Inquiry marked as ${parsed.data.Status}`,
      inquiry: {
        ...updated,
        CreatedAt: updated.CreatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Failed to update demo inquiry:", err);
    return NextResponse.json(
      { success: false, message: "Failed to update demo inquiry." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ sid: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    if (sessionUser.Role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Super Admin access required" },
        { status: 403 }
      );
    }

    const { sid: rawSid } = await context.params;
    const inquirySid = rawSid?.trim();
    if (!isValidSID(inquirySid, SchemaCodes.DemoInquiry)) {
      return NextResponse.json(
        { success: false, message: "Invalid inquiry ID" },
        { status: 400 }
      );
    }

    const existing = await prisma.demoInquiries.findUnique({
      where: { DemoInquirySID: inquirySid },
      select: { DemoInquiryID: true },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Demo inquiry not found" },
        { status: 404 }
      );
    }

    await prisma.demoInquiries.delete({
      where: { DemoInquiryID: existing.DemoInquiryID },
    });

    revalidatePath("/super-admin/demo-inquiries");

    return NextResponse.json({
      success: true,
      message: "Demo inquiry deleted",
    });
  } catch (err) {
    console.error("Failed to delete demo inquiry:", err);
    return NextResponse.json(
      { success: false, message: "Failed to delete demo inquiry." },
      { status: 500 }
    );
  }
}

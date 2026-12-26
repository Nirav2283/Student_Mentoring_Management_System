import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { checkRateLimit, getClientIp } from "@/app/lib/rateLimit";
import { SchemaCodes, generateUniqueSID } from "@/app/lib/schemaCodes";

const demoInquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(120, "Name is too long"),
  role: z
    .string()
    .trim()
    .min(2, "Please select your role")
    .max(80, "Role is too long"),
  institution: z
    .string()
    .trim()
    .min(2, "Please enter your college or university name")
    .max(180, "Institution name is too long"),
  email: z
    .string()
    .trim()
    .email("Please enter a valid official email address")
    .max(160, "Email is too long"),
  mobileNo: z
    .string()
    .trim()
    .max(20, "Mobile number is too long")
    .refine(
      (val) => val === "" || /^[+\d\s\-()]{7,20}$/.test(val),
      "Please enter a valid mobile number"
    )
    .optional(),
  message: z
    .string()
    .trim()
    .max(1500, "Message must be 1500 characters or fewer")
    .optional(),
  requestedPlan: z
    .string()
    .trim()
    .max(80, "Requested plan name is too long")
    .optional(),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`demo-inquiry:${ip}`, 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: `Too many requests. Please try again in ${rate.retryAfterSeconds} seconds.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = demoInquirySchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          message: firstIssue?.message || "Please check the form fields.",
        },
        { status: 400 }
      );
    }

    const { name, role, institution, email, mobileNo, message, requestedPlan } = parsed.data;

    const created = await prisma.demoInquiries.create({
      data: {
        DemoInquirySID: generateUniqueSID(SchemaCodes.DemoInquiry),
        Name: name,
        Role: role,
        Institution: institution,
        Email: email.toLowerCase(),
        MobileNo: mobileNo && mobileNo.length > 0 ? mobileNo : null,
        Message: message && message.length > 0 ? message : null,
        RequestedPlan:
          requestedPlan && requestedPlan.length > 0 ? requestedPlan : null,
        InquiryType: "DEMO",
        Status: "NEW",
      },
      select: {
        DemoInquirySID: true,
        CreatedAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Demo request submitted successfully. Our team will reach out shortly.",
        id: created.DemoInquirySID,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Failed to create demo inquiry:", err);
    return NextResponse.json(
      {
        success: false,
        message: "Could not submit your request right now. Please try again.",
      },
      { status: 500 }
    );
  }
}

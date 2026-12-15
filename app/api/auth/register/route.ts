import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { CollegeRegisterSchema, formatZodErrorMessage } from "@/app/lib/validation";
import {
  ActivityStatusIds,
  SchemaCodes,
  generateUniqueSID,
  signSetupAdminToken,
} from "@/app/lib/schemaCodes";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validated = CollegeRegisterSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { error: formatZodErrorMessage(validated.error) || "Validation failed" },
        { status: 400 }
      );
    }

    const { CollegeName, CollegeCode, Address, Email, Phone } = validated.data;

    const exists = await prisma.colleges.findFirst({
      where: {
        OR: [{ Email }, { CollegeCode }],
      },
    });

    if (exists) {
      const reasons = [];
      if (exists.Email === Email) reasons.push("This email is already registered");
      if (exists.CollegeCode === CollegeCode) reasons.push("This institution code is already in use");
      return NextResponse.json(
        { error: reasons.join(". ") || "College already registered" },
        { status: 409 }
      );
    }

    const college = await prisma.colleges.create({
      data: {
        CollegeSID: generateUniqueSID(SchemaCodes.College),
        CollegeName,
        CollegeCode,
        Email,
        Address,
        Phone,
        ActivityStatusID: ActivityStatusIds.ACTIVE,
      },
    });

    const setupToken = signSetupAdminToken(college.CollegeSID);

    (await cookies()).set("setup_admin_token", setupToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60,
    });

    return NextResponse.json({
      success: true,
      college: {
        CollegeSID: college.CollegeSID,
        CollegeName: college.CollegeName,
        CollegeCode: college.CollegeCode,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: "API is working",
  });
}

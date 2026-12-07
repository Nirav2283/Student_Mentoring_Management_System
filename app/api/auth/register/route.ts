import { NextResponse } from "next/server";
import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/app/lib/prisma";
import { CollegeRegisterSchema, formatZodErrorMessage } from "@/app/lib/validation";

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

    const exists = await prisma.college.findFirst({
      where: {
        OR: [{ Email }, { CollegeCode }],
      },
    });

    if (exists) {
      // Tell the user exactly what's duplicated
      const reasons = [];
      if (exists.Email === Email) reasons.push("This email is already registered");
      if (exists.CollegeCode === CollegeCode) reasons.push("This institution code is already in use");
      return NextResponse.json(
        { error: reasons.join(". ") || "College already registered" },
        { status: 409 }
      );
    }

    const setupToken = crypto.randomBytes(32).toString("hex");

    const college = await prisma.$transaction(async (tx) => {
      const createdCollege = await tx.college.create({
        data: {
          CollegeName,
          CollegeCode,
          Email,
          Address,
          Phone,
        },
      });

      await tx.passwordresettoken.create({
        data: {
          email: `setup-admin:${createdCollege.CollegeID}`,
          token: setupToken,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      return createdCollege;
    });

    (await cookies()).set("setup_admin_token", setupToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60,
    });

    return NextResponse.json({
      success: true,
      college,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

export async function GET() {
    return NextResponse.json({
        message:"API is working"
    })
}
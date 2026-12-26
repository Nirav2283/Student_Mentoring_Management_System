import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { checkFeatureAccess, checkResourceLimit } from "@/app/lib/planEntitlements";
import {
  AccountStatusIds,
  ActivityStatusIds,
  RoleIds,
  SchemaCodes,
  generateUniqueSID,
} from "@/app/lib/schemaCodes";
import {
  departmentSchema,
  educationSchema,
  emailSchema,
  nameSchema,
  optionalDescriptionSchema,
  phoneSchema,
  formatZodErrorMessage,
} from "@/app/lib/validation";

const MentorCsvRowSchema = z.object({
  rowNumber: z.number().int().positive(),
  MentorName: nameSchema,
  DepartmentName: departmentSchema,
  Education: educationSchema,
  EmailAddress: emailSchema,
  MobileNo: phoneSchema,
  Description: optionalDescriptionSchema,
});

const ImportRequestSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(5000),
  autoCreateDepartments: z.boolean().optional().default(true),
  declaredTotalRows: z.number().int().positive().max(50000).optional(),
});

export async function POST(req: Request) {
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
        { success: false, message: "Forbidden: Admin access required" },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const bodyParsed = ImportRequestSchema.safeParse(body);
    if (!bodyParsed.success) {
      return NextResponse.json(
        { success: false, message: formatZodErrorMessage(bodyParsed.error) },
        { status: 400 }
      );
    }

    const CollegeID = sessionUser.CollegeID;
    const { rows, autoCreateDepartments, declaredTotalRows } = bodyParsed.data;

    const featureCheck = await checkFeatureAccess(
      CollegeID,
      "featCsvImport",
      "CSV Bulk Import"
    );
    if (!featureCheck.allowed) {
      return NextResponse.json(
        { success: false, message: featureCheck.message },
        { status: 403 }
      );
    }

    // All-or-nothing check against plan mentor limit BEFORE inserting any row
    const intendedCount = Math.max(rows.length, declaredTotalRows ?? 0);
    const totalLimitCheck = await checkResourceLimit(CollegeID, "mentors", intendedCount);
    if (!totalLimitCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          limitExceeded: true,
          message: totalLimitCheck.message,
        },
        { status: 403 }
      );
    }

    const existingDepartments = await prisma.departments.findMany({
      where: { CollegeID },
      select: { DepartmentID: true, DepartmentName: true },
    });
    const deptMap = new Map<string, number>();
    for (const d of existingDepartments) {
      deptMap.set(d.DepartmentName.trim().toLowerCase(), d.DepartmentID);
    }

    const validRows: Array<z.infer<typeof MentorCsvRowSchema>> = [];
    const errors: Array<{
      rowNumber: number;
      email: string;
      reason: string;
    }> = [];

    const seenEmailsInBatch = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i];
      const rowNumber =
        typeof raw.rowNumber === "number" ? raw.rowNumber : i + 2;

      const parsed = MentorCsvRowSchema.safeParse({
        rowNumber,
        MentorName: raw.MentorName,
        DepartmentName: raw.DepartmentName ?? raw.Department,
        Education: raw.Education,
        EmailAddress: raw.EmailAddress,
        MobileNo: raw.MobileNo,
        Description: raw.Description,
      });

      if (!parsed.success) {
        errors.push({
          rowNumber,
          email: String(raw.EmailAddress ?? ""),
          reason: formatZodErrorMessage(parsed.error),
        });
        continue;
      }

      const lowerEmail = parsed.data.EmailAddress.toLowerCase();
      if (seenEmailsInBatch.has(lowerEmail)) {
        errors.push({
          rowNumber,
          email: parsed.data.EmailAddress,
          reason: "Duplicate email in CSV file.",
        });
        continue;
      }

      seenEmailsInBatch.add(lowerEmail);
      validRows.push(parsed.data);
    }

    if (validRows.length === 0) {
      return NextResponse.json({
        success: true,
        importedCount: 0,
        skippedCount: errors.length,
        errors,
      });
    }

    const existingUsers = await prisma.users.findMany({
      where: {
        Email: {
          in: validRows.map((r) => r.EmailAddress.toLowerCase()),
          mode: "insensitive",
        },
      },
      select: { Email: true },
    });
    const existingEmailSet = new Set(
      existingUsers.map((u) => u.Email.trim().toLowerCase())
    );

    const rowsToInsert: Array<
      z.infer<typeof MentorCsvRowSchema> & { DepartmentID: number }
    > = [];

    for (const r of validRows) {
      if (existingEmailSet.has(r.EmailAddress.toLowerCase())) {
        errors.push({
          rowNumber: r.rowNumber,
          email: r.EmailAddress,
          reason: "An account with this email already exists.",
        });
        continue;
      }

      const deptKey = r.DepartmentName.trim().toLowerCase();
      let deptId = deptMap.get(deptKey);

      if (!deptId) {
        if (!autoCreateDepartments) {
          errors.push({
            rowNumber: r.rowNumber,
            email: r.EmailAddress,
            reason: `Department "${r.DepartmentName}" does not exist.`,
          });
          continue;
        }
        const createdDept = await prisma.departments.create({
          data: {
            DepartmentSID: generateUniqueSID(SchemaCodes.Department),
            CollegeID,
            DepartmentName: r.DepartmentName.trim(),
            ActivityStatusID: ActivityStatusIds.ACTIVE,
          },
          select: { DepartmentID: true },
        });
        deptId = createdDept.DepartmentID;
        deptMap.set(deptKey, deptId);
      }

      rowsToInsert.push({ ...r, DepartmentID: deptId });
    }

    let importedCount = 0;
    if (rowsToInsert.length > 0) {
      const insertLimitCheck = await checkResourceLimit(
        CollegeID,
        "mentors",
        rowsToInsert.length
      );
      if (!insertLimitCheck.allowed) {
        return NextResponse.json(
          {
            success: false,
            limitExceeded: true,
            message: insertLimitCheck.message,
          },
          { status: 403 }
        );
      }

      await prisma.$transaction(
        async (tx) => {
          const createdUsers = await tx.users.createManyAndReturn({
            data: rowsToInsert.map((r) => ({
              UserSID: generateUniqueSID(SchemaCodes.User),
              Name: r.MentorName.trim(),
              Email: r.EmailAddress.trim().toLowerCase(),
              MobileNo: r.MobileNo.trim(),
              RoleID: RoleIds.MENTOR,
              CollegeID,
              AccountStatusID: AccountStatusIds.INVITED,
              EmailVerified: 0,
            })),
            select: { UserID: true, Email: true },
          });

          const userIdByEmail = new Map(
            createdUsers.map((u) => [u.Email.toLowerCase(), u.UserID])
          );

          await tx.mentors.createMany({
            data: rowsToInsert.map((r) => ({
              MentorSID: generateUniqueSID(SchemaCodes.Mentor),
              UserID: userIdByEmail.get(r.EmailAddress.trim().toLowerCase())!,
              CollegeID,
              DepartmentID: r.DepartmentID,
              Education: r.Education.trim(),
              Description: r.Description ?? null,
            })),
          });

          importedCount = rowsToInsert.length;
        },
        { maxWait: 10000, timeout: 30000 }
      );
    }

    revalidatePath("/admin/mentors");
    revalidatePath("/admin/departments");
    revalidatePath("/admin/dashboard");

    return NextResponse.json({
      success: true,
      importedCount,
      skippedCount: errors.length,
      errors,
    });
  } catch (err) {
    console.error("Failed to bulk import mentors:", err);
    return NextResponse.json(
      { success: false, message: "Failed to import mentors. Please try again." },
      { status: 500 }
    );
  }
}

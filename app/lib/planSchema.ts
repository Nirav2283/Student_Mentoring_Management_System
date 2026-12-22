import { z } from "zod";

export const planInputSchema = z.object({
  name: z.string().trim().min(2, "Plan name must be at least 2 characters").max(60),
  bestFor: z.string().trim().min(2, "Best For purpose is required").max(160),
  priceLabel: z
    .string()
    .trim()
    .min(1, "Monthly price is required")
    .max(20, "Monthly price is too long")
    .refine((val) => !val.includes("₹"), {
      message: "Do not enter the ₹ symbol; enter numeric price only",
    })
    .refine((val) => /^\d[\d,]*$/.test(val), {
      message: "Enter digits only for Monthly price (e.g. 1000 or 0)",
    })
    .transform((val) => val.replace(/,/g, "")),
  yearlyPrice: z
    .string()
    .trim()
    .max(20, "Yearly price is too long")
    .optional()
    .nullable()
    .refine((val) => !val || !val.includes("₹"), {
      message: "Do not enter the ₹ symbol in Yearly Price; enter digits only",
    })
    .refine((val) => !val || /^\d[\d,]*$/.test(val), {
      message: "Enter digits only for Yearly Price (e.g. 11000)",
    })
    .transform((val) => (val ? val.replace(/,/g, "") : null)),
  originalPrice: z
    .string()
    .trim()
    .max(20, "Original price is too long")
    .optional()
    .nullable()
    .refine((val) => !val || !val.includes("₹"), {
      message: "Do not enter the ₹ symbol in Original Price; enter digits only",
    })
    .refine((val) => !val || /^\d[\d,]*$/.test(val), {
      message: "Enter digits only for Original Price (e.g. 12000)",
    })
    .transform((val) => (val ? val.replace(/,/g, "") : null)),
  billingPeriod: z.enum(["Monthly", "Yearly"]).default("Monthly"),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  ctaType: z.enum(["TRY_FREE", "DEMO"]).default("DEMO"),
  isPopular: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  maxInstitutes: z.coerce.number().int().min(-1).max(100000).default(1),
  maxDepartments: z.coerce.number().int().min(-1).max(100000).default(1),
  maxStudents: z.coerce.number().int().min(-1).max(1000000).default(30),
  maxMentors: z.coerce.number().int().min(-1).max(100000).default(10),
  aiVoiceCheckIn: z.boolean().default(false),
  aiFeedbackPolish: z.boolean().default(false),
  aiWhatsappUpdates: z.boolean().default(false),
  aiAdminChat: z.boolean().default(false),
  featCoreMentoring: z.boolean().default(true),
  featCsvImport: z.boolean().default(false),
  featMentorMapping: z.boolean().default(true),
  featAttendance: z.boolean().default(true),
  featEmailReminders: z.boolean().default(false),
  featPrintRecords: z.boolean().default(false),
  featReportsAnalytics: z.boolean().default(false),
  trialFeatures: z.string().trim().max(240).optional().nullable(),
});

export type PlanInput = z.infer<typeof planInputSchema>;

export interface SubscriptionPlanDTO {
  PlanSID: string;
  Name: string;
  BestFor: string;
  PriceLabel: string;
  YearlyPrice: string | null;
  OriginalPrice: string | null;
  BillingPeriod: string;
  DisplayOrder: number;
  CtaType: "TRY_FREE" | "DEMO";
  IsPopular: boolean;
  IsPublished: boolean;
  MaxInstitutes: number;
  MaxDepartments: number;
  MaxStudents: number;
  MaxMentors: number;
  AiVoiceCheckIn: boolean;
  AiFeedbackPolish: boolean;
  AiWhatsappUpdates: boolean;
  AiAdminChat: boolean;
  FeatCoreMentoring: boolean;
  FeatCsvImport: boolean;
  FeatMentorMapping: boolean;
  FeatAttendance: boolean;
  FeatEmailReminders: boolean;
  FeatPrintRecords: boolean;
  FeatReportsAnalytics: boolean;
  TrialFeatures: string | null;
  CreatedAt: string;
  UpdatedAt: string;
}

export const AI_FEATURE_OPTIONS = [
  {
    key: "aiVoiceCheckIn",
    dbKey: "AiVoiceCheckIn",
    label: "AI Voice Check-In",
    description: "Voice-to-text mentoring session intake and check-ins",
  },
  {
    key: "aiFeedbackPolish",
    dbKey: "AiFeedbackPolish",
    label: "Constructive Feedback Polish",
    description: "AI-assisted refinement for mentor remarks & action plans",
  },
  {
    key: "aiWhatsappUpdates",
    dbKey: "AiWhatsappUpdates",
    label: "Multilingual WhatsApp Parent Updates",
    description: "Automated localized mentoring summaries for parents",
  },
  {
    key: "aiAdminChat",
    dbKey: "AiAdminChat",
    label: "Admin AI Chat Assistant",
    description: "Natural-language institutional queries & insight assistant",
  },
] as const;

export const MENTORA_FEATURE_OPTIONS = [
  {
    key: "featCoreMentoring",
    dbKey: "FeatCoreMentoring",
    label: "Core Mentoring & Session Logs",
    description: "Structured mentoring meetings, remarks & learner profiles",
  },
  {
    key: "featCsvImport",
    dbKey: "FeatCsvImport",
    label: "Bulk CSV Import",
    description: "Import students, mentors and batch rosters via CSV",
  },
  {
    key: "featMentorMapping",
    dbKey: "FeatMentorMapping",
    label: "Mentor Mapping & Batch Promotion",
    description: "Assign mentors to cohorts and promote academic batches",
  },
  {
    key: "featAttendance",
    dbKey: "FeatAttendance",
    label: "Attendance Tracking",
    description: "Track mentoring session attendance & participation",
  },
  {
    key: "featEmailReminders",
    dbKey: "FeatEmailReminders",
    label: "Email Mentoring Reminders",
    description: "Automated session reminders and follow-up notifications",
  },
  {
    key: "featPrintRecords",
    dbKey: "FeatPrintRecords",
    label: "Printable Official Records",
    description: "Print-ready NAAC/NBA mentoring dossiers & student records",
  },
  {
    key: "featReportsAnalytics",
    dbKey: "FeatReportsAnalytics",
    label: "Reports & Yearly Analytics",
    description: "Department-wise mentoring coverage, risk flags & exports",
  },
] as const;

export function formatPlanLimit(value: number, singular: string, plural: string): string {
  if (value === -1) return "Unlimited";
  if (value === 0) return "None";
  return `${value.toLocaleString("en-IN")} ${value === 1 ? singular : plural}`;
}

export function normalizeBillingPeriod(period: string): "Monthly" | "Yearly" {
  return period.toLowerCase().includes("year") ? "Yearly" : "Monthly";
}

export function formatNumericRupee(priceValue: string): string {
  const clean = priceValue.replace(/₹/g, "").replace(/,/g, "").trim();
  if (/^\d+$/.test(clean)) {
    return `₹${Number(clean).toLocaleString("en-IN")}`;
  }
  return clean ? `₹${clean}` : "₹0";
}

export function getBillingSuffix(billingPeriod: string): "/month" | "/year" {
  return normalizeBillingPeriod(billingPeriod) === "Yearly"
    ? "/year"
    : "/month";
}

export function getYearlyPricing(
  monthlyPrice: string,
  yearlyPrice?: string | null,
  originalPriceOverride?: string | null
): {
  yearlyAmount: number;
  crossedAmount: number;
  savings: number;
} {
  const monthlyClean = monthlyPrice.replace(/[^0-9]/g, "");
  const monthlyNum = monthlyClean ? Number(monthlyClean) : 0;
  const calculatedAnnual = monthlyNum * 12;

  const yearlyClean = yearlyPrice?.replace(/[^0-9]/g, "") ?? "";
  const yearlyAmount = yearlyClean !== "" ? Number(yearlyClean) : calculatedAnnual;

  const originalClean = originalPriceOverride?.replace(/[^0-9]/g, "") ?? "";
  const crossedAmount =
    originalClean !== ""
      ? Number(originalClean)
      : yearlyAmount < calculatedAnnual
        ? calculatedAnnual
        : 0;

  const savings =
    crossedAmount > yearlyAmount ? crossedAmount - yearlyAmount : 0;

  return { yearlyAmount, crossedAmount, savings };
}

export interface SubscriptionPlanDbRow {
  PlanSID: string;
  Name: string;
  BestFor: string;
  PriceLabel: string;
  YearlyPrice: string | null;
  OriginalPrice: string | null;
  BillingPeriod: string;
  DisplayOrder: number;
  CtaType: string;
  IsPopular: number;
  IsPublished: number;
  MaxInstitutes: number;
  MaxDepartments: number;
  MaxStudents: number;
  MaxMentors: number;
  AiVoiceCheckIn: number;
  AiFeedbackPolish: number;
  AiWhatsappUpdates: number;
  AiAdminChat: number;
  FeatCoreMentoring: number;
  FeatCsvImport: number;
  FeatMentorMapping: number;
  FeatAttendance: number;
  FeatEmailReminders: number;
  FeatPrintRecords: number;
  FeatReportsAnalytics: number;
  TrialFeatures: string | null;
  CreatedAt: Date;
  UpdatedAt: Date;
}

export function mapPlanRowToDTO(row: SubscriptionPlanDbRow): SubscriptionPlanDTO {
  return {
    PlanSID: row.PlanSID,
    Name: row.Name,
    BestFor: row.BestFor,
    PriceLabel: row.PriceLabel,
    YearlyPrice: row.YearlyPrice,
    OriginalPrice: row.OriginalPrice,
    BillingPeriod: row.BillingPeriod,
    DisplayOrder: row.DisplayOrder,
    CtaType: row.CtaType === "TRY_FREE" ? "TRY_FREE" : "DEMO",
    IsPopular: row.IsPopular === 1,
    IsPublished: row.IsPublished === 1,
    MaxInstitutes: row.MaxInstitutes,
    MaxDepartments: row.MaxDepartments,
    MaxStudents: row.MaxStudents,
    MaxMentors: row.MaxMentors,
    AiVoiceCheckIn: row.AiVoiceCheckIn === 1,
    AiFeedbackPolish: row.AiFeedbackPolish === 1,
    AiWhatsappUpdates: row.AiWhatsappUpdates === 1,
    AiAdminChat: row.AiAdminChat === 1,
    FeatCoreMentoring: row.FeatCoreMentoring === 1,
    FeatCsvImport: row.FeatCsvImport === 1,
    FeatMentorMapping: row.FeatMentorMapping === 1,
    FeatAttendance: row.FeatAttendance === 1,
    FeatEmailReminders: row.FeatEmailReminders === 1,
    FeatPrintRecords: row.FeatPrintRecords === 1,
    FeatReportsAnalytics: row.FeatReportsAnalytics === 1,
    TrialFeatures: row.TrialFeatures,
    CreatedAt: row.CreatedAt.toISOString(),
    UpdatedAt: row.UpdatedAt.toISOString(),
  };
}

export function planInputToDbFlags(data: PlanInput) {
  return {
    IsPopular: data.isPopular ? 1 : 0,
    IsPublished: data.isPublished ? 1 : 0,
    AiVoiceCheckIn: data.aiVoiceCheckIn ? 1 : 0,
    AiFeedbackPolish: data.aiFeedbackPolish ? 1 : 0,
    AiWhatsappUpdates: data.aiWhatsappUpdates ? 1 : 0,
    AiAdminChat: data.aiAdminChat ? 1 : 0,
    FeatCoreMentoring: data.featCoreMentoring ? 1 : 0,
    FeatCsvImport: data.featCsvImport ? 1 : 0,
    FeatMentorMapping: data.featMentorMapping ? 1 : 0,
    FeatAttendance: data.featAttendance ? 1 : 0,
    FeatEmailReminders: data.featEmailReminders ? 1 : 0,
    FeatPrintRecords: data.featPrintRecords ? 1 : 0,
    FeatReportsAnalytics: data.featReportsAnalytics ? 1 : 0,
  };
}

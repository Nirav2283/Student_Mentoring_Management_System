import { z } from "zod";
import {
  AI_FEATURE_OPTIONS,
  MENTORA_FEATURE_OPTIONS,
  getYearlyPricing,
  type SubscriptionPlanDTO,
} from "@/app/lib/planSchema";

export type GstSupplyType = "INTRA_STATE" | "INTER_STATE";
export type SubscriptionKind = "NEW" | "RENEWAL" | "UPGRADE";

export interface InvoiceLegalMeta {
  legalBillingName?: string | null;
  billingAddress?: string | null;
  billingState?: string | null;
  billingPinCode?: string | null;
  buyerGstin?: string | null;
  poNumber?: string | null;
  poDate?: string | null;
  quotationNumber?: string | null;
  subscriptionType?: SubscriptionKind;
  gstEnabled?: boolean;
  gstRatePercent?: number;
  supplyType?: GstSupplyType;
  placeOfSupply?: string | null;
  sacCode?: string | null;
  reverseCharge?: boolean;
  tdsAmountInr?: number;
  tdsCertificateRef?: string | null;
}

export interface PlanSnapshotData extends InvoiceLegalMeta {
  planSid: string;
  planName: string;
  bestFor: string;
  billingCycle: "Monthly" | "Yearly";
  listPriceInr: number;
  negotiatedPriceInr: number;
  issueDate?: string;
  dueDate?: string;
  demoInquirySid?: string | null;
  limits: {
    maxInstitutes: number;
    maxDepartments: number;
    maxStudents: number;
    maxMentors: number;
  };
  aiFeatures: {
    aiVoiceCheckIn: boolean;
    aiFeedbackPolish: boolean;
    aiWhatsappUpdates: boolean;
    aiAdminChat: boolean;
  };
  mentoraFeatures: {
    featCoreMentoring: boolean;
    featCsvImport: boolean;
    featMentorMapping: boolean;
    featAttendance: boolean;
    featEmailReminders: boolean;
    featPrintRecords: boolean;
    featReportsAnalytics: boolean;
  };
}

export const INVOICE_TERMS_AND_CONDITIONS: string[] = [
  "Payment Terms: Full payment is due within 15 days of the invoice date, unless otherwise agreed in writing.",
  "Subscription Activation: Access is enabled after verification of full payment and completion of account activation.",
  "Cheque Payments: All cheque payments are subject to successful bank clearance.",
  "Subscription Validity: Valid only for the agreed duration specified in the accepted order.",
  "Usage Limits: The institution must operate within the purchased institute, department, student, and mentor limits.",
  "Additional Charges: Extra users, custom development, or additional modules require written approval.",
  "Renewal Policy: Subscriptions require manual renewal. No automatic deduction will be made.",
  "Cancellation & Refunds: Handled as per the agreed subscription and refund policy.",
  "Late Payment: Access may be restricted after expiry if renewal payment remains outstanding.",
  "Tax Deductions (TDS): Applicable TDS deduction details and certificate must be shared within the prescribed period.",
  "Data Protection: Institutional and student data are handled per the agreed privacy and data processing terms.",
  "Billing Disputes: Report any invoice discrepancy within 7 days of receipt for prompt resolution.",
  "Governing Agreement: Subject to the accepted quotation and applicable subscription agreement between both parties.",
];

export function getFinancialYearCode(date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
}

export interface InvoiceTotals {
  listPriceInr: number;
  discountInr: number;
  taxableInr: number;
  gstEnabled: boolean;
  gstRatePercent: number;
  supplyType: GstSupplyType;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  taxTotalInr: number;
  grandTotalInr: number;
  paidInr: number;
  tdsInr: number;
  balanceDueInr: number;
}

export function computeInvoiceTotals(
  snapshot: Partial<PlanSnapshotData> | null | undefined,
  amountDueMinor: number,
  verifiedPaidMinor: number
): InvoiceTotals {
  const baseDealInr = Math.round(
    snapshot?.negotiatedPriceInr ?? amountDueMinor / 100
  );
  const listPriceInr = Math.round(snapshot?.listPriceInr ?? baseDealInr);
  const discountInr = Math.max(0, listPriceInr - baseDealInr);
  const taxableInr = Math.max(0, baseDealInr);

  const gstEnabled = Boolean(snapshot?.gstEnabled);
  const gstRatePercent = gstEnabled ? Number(snapshot?.gstRatePercent ?? 18) : 0;
  const supplyType: GstSupplyType =
    snapshot?.supplyType === "INTER_STATE" ? "INTER_STATE" : "INTRA_STATE";

  let cgstInr = 0;
  let sgstInr = 0;
  let igstInr = 0;
  if (gstEnabled && gstRatePercent > 0) {
    if (supplyType === "INTRA_STATE") {
      const half = Math.round((taxableInr * (gstRatePercent / 2)) / 100);
      cgstInr = half;
      sgstInr = half;
    } else {
      igstInr = Math.round((taxableInr * gstRatePercent) / 100);
    }
  }

  const taxTotalInr = cgstInr + sgstInr + igstInr;
  const grandTotalInr = taxableInr + taxTotalInr;
  const paidInr = Math.round(verifiedPaidMinor / 100);
  const tdsInr = Math.max(0, Math.round(Number(snapshot?.tdsAmountInr ?? 0)));
  const balanceDueInr = Math.max(0, grandTotalInr - paidInr - tdsInr);

  return {
    listPriceInr,
    discountInr,
    taxableInr,
    gstEnabled,
    gstRatePercent,
    supplyType,
    cgstInr,
    sgstInr,
    igstInr,
    taxTotalInr,
    grandTotalInr,
    paidInr,
    tdsInr,
    balanceDueInr,
  };
}

export function getDisplayInvoiceStatus(
  rawStatus: string,
  dueDateIso?: string | null,
  balanceDueInr?: number
): string {
  if (rawStatus === "PAID" || (balanceDueInr !== undefined && balanceDueInr <= 0)) {
    return "PAID";
  }
  if (rawStatus === "CANCELLED" || rawStatus === "CREDITED" || rawStatus === "DRAFT") {
    return rawStatus;
  }
  if (dueDateIso) {
    const due = new Date(dueDateIso);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!Number.isNaN(due.getTime()) && due < today) {
      return "OVERDUE";
    }
  }
  return rawStatus;
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]}-${ONES[o]}` : TENS[t];
}

function threeDigitsToWords(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h && rem) return `${ONES[h]} Hundred ${twoDigitsToWords(rem)}`;
  if (h) return `${ONES[h]} Hundred`;
  return twoDigitsToWords(rem);
}

/** Converts an INR integer to Indian numbering words (Crore / Lakh / Thousand). */
export function amountInWordsInr(amount: number): string {
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return "Zero Indian rupees only";

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  if (crore) parts.push(`${threeDigitsToWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (rest) parts.push(threeDigitsToWords(rest));

  return `${parts.join(" ")} Indian rupees only`;
}

export function buildPlanSnapshot(
  plan: SubscriptionPlanDTO,
  billingCycle: "Monthly" | "Yearly",
  negotiatedPriceInr: number
): PlanSnapshotData {
  const monthlyNum = Number(String(plan.PriceLabel || "0").replace(/,/g, "")) || 0;
  const yearlyInfo = getYearlyPricing(
    plan.PriceLabel || "0",
    plan.YearlyPrice,
    plan.OriginalPrice
  );
  const listPriceInr =
    billingCycle === "Yearly" ? yearlyInfo.yearlyAmount : monthlyNum;

  return {
    planSid: plan.PlanSID,
    planName: plan.Name,
    bestFor: plan.BestFor,
    billingCycle,
    listPriceInr,
    negotiatedPriceInr,
    limits: {
      maxInstitutes: plan.MaxInstitutes,
      maxDepartments: plan.MaxDepartments,
      maxStudents: plan.MaxStudents,
      maxMentors: plan.MaxMentors,
    },
    aiFeatures: {
      aiVoiceCheckIn: plan.AiVoiceCheckIn,
      aiFeedbackPolish: plan.AiFeedbackPolish,
      aiWhatsappUpdates: plan.AiWhatsappUpdates,
      aiAdminChat: plan.AiAdminChat,
    },
    mentoraFeatures: {
      featCoreMentoring: plan.FeatCoreMentoring,
      featCsvImport: plan.FeatCsvImport,
      featMentorMapping: plan.FeatMentorMapping,
      featAttendance: plan.FeatAttendance,
      featEmailReminders: plan.FeatEmailReminders,
      featPrintRecords: plan.FeatPrintRecords,
      featReportsAnalytics: plan.FeatReportsAnalytics,
    },
  };
}

export function getIncludedFeatureLabels(snapshot: PlanSnapshotData): {
  mentora: Array<{ key: string; label: string; description: string; included: boolean }>;
  ai: Array<{ key: string; label: string; description: string; included: boolean }>;
} {
  const mentora = MENTORA_FEATURE_OPTIONS.map((opt) => {
    const key = opt.key as keyof PlanSnapshotData["mentoraFeatures"];
    return {
      key: opt.key,
      label: opt.label,
      description: opt.description,
      included: Boolean(snapshot.mentoraFeatures?.[key]),
    };
  });

  const ai = AI_FEATURE_OPTIONS.map((opt) => {
    const key = opt.key as keyof PlanSnapshotData["aiFeatures"];
    return {
      key: opt.key,
      label: opt.label,
      description: opt.description,
      included: Boolean(snapshot.aiFeatures?.[key]),
    };
  });

  return { mentora, ai };
}

export const createBillingOrderSchema = z.object({
  planSid: z.string().trim().min(1, "Please select a subscription plan"),
  billingCycle: z.enum(["Monthly", "Yearly"]).default("Yearly"),
  negotiatedAmountInr: z.coerce
    .number()
    .int()
    .min(0, "Deal amount cannot be negative")
    .max(100000000),
  collegeId: z.coerce.number().int().positive().optional().nullable(),
  demoInquirySid: z.string().trim().optional().nullable(),
  buyerName: z.string().trim().min(2, "Contact person name is required").max(120),
  buyerInstitution: z.string().trim().min(2, "College/Institution name is required").max(180),
  buyerEmail: z.string().trim().email("Valid billing email is required").max(160),
  buyerPhone: z.string().trim().max(30).optional().nullable(),
  issueDate: z.string().trim().min(1, "Issue date is required"),
  dueDate: z.string().trim().min(1, "Due date is required"),
  termStartsAt: z.string().trim().min(1, "Term start date is required"),
  termEndsAt: z.string().trim().min(1, "Term end date is required"),
  paymentInstructions: z.string().trim().max(1000).optional().nullable(),
  notes: z.string().trim().max(1500).optional().nullable(),
  // Optional legal / GST / PO / TDS metadata
  legalBillingName: z.string().trim().max(180).optional().nullable(),
  billingAddress: z.string().trim().max(300).optional().nullable(),
  billingState: z.string().trim().max(80).optional().nullable(),
  billingPinCode: z.string().trim().max(12).optional().nullable(),
  buyerGstin: z.string().trim().max(20).optional().nullable(),
  poNumber: z.string().trim().max(60).optional().nullable(),
  poDate: z.string().trim().max(30).optional().nullable(),
  quotationNumber: z.string().trim().max(60).optional().nullable(),
  subscriptionType: z.enum(["NEW", "RENEWAL", "UPGRADE"]).optional().default("NEW"),
  gstEnabled: z.boolean().optional().default(false),
  gstRatePercent: z.coerce.number().min(0).max(28).optional().default(18),
  supplyType: z.enum(["INTRA_STATE", "INTER_STATE"]).optional().default("INTRA_STATE"),
  placeOfSupply: z.string().trim().max(80).optional().nullable(),
  sacCode: z.string().trim().max(16).optional().nullable(),
  reverseCharge: z.boolean().optional().default(false),
  tdsAmountInr: z.coerce.number().int().min(0).max(100000000).optional().default(0),
  tdsCertificateRef: z.string().trim().max(80).optional().nullable(),
});

export const recordManualPaymentSchema = z.object({
  orderSid: z.string().trim().min(1, "Order is required"),
  method: z.enum(["UPI", "NEFT", "RTGS", "IMPS", "CHEQUE", "BANK_TRANSFER", "CASH"]),
  amountInr: z.coerce.number().int().min(1, "Payment amount must be at least ₹1"),
  reference: z.string().trim().max(120).optional().nullable(),
  bankName: z.string().trim().max(120).optional().nullable(),
  receivedAt: z.string().trim().min(1, "Payment received date is required"),
  proofNote: z.string().trim().max(500).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
  verifyImmediately: z.boolean().default(false),
});

export const sendActivationEmailSchema = z.object({
  orderSid: z.string().trim().min(1, "Please select a college / paid order"),
  recipientEmail: z.string().trim().email("Valid recipient email is required"),
  subject: z.string().trim().min(3, "Email subject is required").max(200),
  bodyHtml: z.string().trim().min(10, "Email body is required").max(20000),
});

export const completeActivationSchema = z.object({
  token: z.string().trim().min(10, "Invalid activation token"),
  collegeName: z.string().trim().min(2, "College name is required").max(180),
  collegeCode: z
    .string()
    .trim()
    .min(2, "College code is required")
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, "College code may only contain letters, numbers, - and _"),
  officialEmail: z.string().trim().email("Valid official college email is required").max(160),
  phone: z.string().trim().min(7, "Phone number is required").max(25),
  address: z.string().trim().min(4, "Address is required").max(500),
  adminName: z.string().trim().min(2, "Admin name is required").max(120),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
});

export function generateInvoiceNumber(): string {
  const fy = getFinancialYearCode();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MT/${fy}/${rand}`;
}

export function generateReceiptNumber(): string {
  const fy = getFinancialYearCode();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RC/${fy}/${rand}`;
}

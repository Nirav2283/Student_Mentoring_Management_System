import path from "path";
import sharp from "sharp";
import {
  amountInWordsInr,
  computeInvoiceTotals,
  getDisplayInvoiceStatus,
  getIncludedFeatureLabels,
  INVOICE_TERMS_AND_CONDITIONS,
  type PlanSnapshotData,
} from "@/app/lib/billingSchema";
import type { MentoraSellerDetails } from "@/app/lib/billingServer";

export interface InvoicePdfInput {
  invoiceNumber: string;
  orderSid: string;
  status: string;
  buyerInstitution: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string | null;
  issueDate: string;
  dueDate: string;
  termStartsAt?: string | null;
  termEndsAt?: string | null;
  amountDueMinor: number;
  notes?: string | null;
  paymentInstructions?: string | null;
  snapshot: PlanSnapshotData;
  seller: MentoraSellerDetails;
  verifiedPayments: Array<{
    receiptNumber?: string | null;
    method: string;
    reference?: string | null;
    amountMinor: number;
    receivedAt: string;
  }>;
}

let cachedLogoJpeg: { data: Buffer; width: number; height: number } | null = null;

async function getLogoJpeg(): Promise<{
  data: Buffer;
  width: number;
  height: number;
} | null> {
  if (cachedLogoJpeg) return cachedLogoJpeg;
  try {
    const logoPath = path.join(process.cwd(), "public", "Mentora.png");
    const { data, info } = await sharp(logoPath)
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .resize({ width: 480, withoutEnlargement: true })
      .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
      .toBuffer({ resolveWithObject: true });
    cachedLogoJpeg = { data, width: info.width, height: info.height };
    return cachedLogoJpeg;
  } catch (err) {
    console.error("Failed to embed Mentora logo in invoice PDF:", err);
    return null;
  }
}

function pdfEscape(input: string): string {
  return String(input || "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function fmtDate(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function fmtRs(amountInr: number): string {
  return `Rs. ${Number(amountInr || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current ? `${current} ${w}` : w).length <= maxChars) {
      current = current ? `${current} ${w}` : w;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a single-page A4 invoice PDF matching the clean black-header
 * bordered layout with the real embedded Mentora logo (via sharp JPEG XObject).
 */
export async function buildInvoicePdfBuffer(
  inv: InvoicePdfInput
): Promise<Buffer> {
  const W = 595; // A4 width (pt)
  const H = 842; // A4 height (pt)
  const M = 32; // margin
  const CW = W - M * 2; // content width (531pt)
  const cmds: string[] = [];

  const drawText = (
    text: string,
    x: number,
    y: number,
    size = 9,
    bold = false,
    color = "0.08 0.08 0.08"
  ) => {
    const font = bold ? "/F2" : "/F1";
    cmds.push(
      `BT ${color} rg ${font} ${size} Tf 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${pdfEscape(text)}) Tj ET`
    );
  };

  const drawCenterText = (
    text: string,
    centerX: number,
    y: number,
    size = 9,
    bold = false,
    color = "0.08 0.08 0.08"
  ) => {
    const factor = bold ? 0.54 : 0.49;
    const estW = text.length * size * factor;
    drawText(text, centerX - estW / 2, y, size, bold, color);
  };

  const drawRightText = (
    text: string,
    rightX: number,
    y: number,
    size = 9,
    bold = false,
    color = "0.08 0.08 0.08"
  ) => {
    const factor = bold ? 0.54 : 0.49;
    const estW = text.length * size * factor;
    drawText(text, Math.max(M, rightX - estW), y, size, bold, color);
  };

  const drawLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width = 0.75,
    color = "0.10 0.10 0.10"
  ) => {
    cmds.push(
      `q ${color} RG ${width} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S Q`
    );
  };

  const drawRectFill = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill = "0 0 0"
  ) => {
    cmds.push(
      `q ${fill} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f Q`
    );
  };

  const drawRectStroke = (
    x: number,
    y: number,
    w: number,
    h: number,
    width = 0.75,
    color = "0.15 0.15 0.15"
  ) => {
    cmds.push(
      `q ${color} RG ${width} w ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S Q`
    );
  };

  const logo = await getLogoJpeg();
  const snap = inv.snapshot || ({} as PlanSnapshotData);
  const seller = inv.seller;
  const verifiedPaidMinor = inv.verifiedPayments.reduce(
    (sum, p) => sum + p.amountMinor,
    0
  );
  const totals = computeInvoiceTotals(snap, inv.amountDueMinor, verifiedPaidMinor);
  const displayStatus = getDisplayInvoiceStatus(
    inv.status,
    inv.dueDate,
    totals.balanceDueInr
  );
  const docTitle = totals.gstEnabled ? "Tax Invoice" : "Commercial Invoice";

  // ── TOP HEADER: Logo (left) + Centered Company Name & Contact Line ──
  let y = H - 30;
  if (logo) {
    const logoW = 114;
    const logoH = Math.round((logo.height / logo.width) * logoW);
    cmds.push(
      `q ${logoW.toFixed(1)} 0 0 ${logoH.toFixed(1)} ${M.toFixed(1)} ${(y - logoH + 4).toFixed(1)} cm /Im1 Do Q`
    );
  } else {
    drawText("MENTORA", M, y - 18, 18, true);
  }

  const companyTitle =
    seller.legalName && seller.legalName !== "Mentora"
      ? seller.legalName
      : "Mentora";
  drawCenterText(companyTitle, W / 2 + 12, y - 18, 18, true, "0 0 0");

  const contactBits = [
    seller.billingEmail ? `Email: ${seller.billingEmail}` : "",
    seller.phone ? `Mobile Number: ${seller.phone}` : "",
    seller.gstin ? `GSTIN: ${seller.gstin}` : "",
    seller.pan ? `PAN: ${seller.pan}` : "",
  ].filter(Boolean);
  if (contactBits.length > 0) {
    drawCenterText(contactBits.join(",  "), W / 2 + 12, y - 42, 8.2, false, "0.20 0.20 0.20");
  }
  if (seller.address) {
    drawCenterText(seller.address, W / 2 + 12, y - 54, 7.6, false, "0.35 0.35 0.35");
  }

  y -= 66;
  drawLine(M, y, W - M, y, 1.5, "0 0 0");

  // ── CENTERED DOCUMENT TITLE ──
  y -= 28;
  drawCenterText(docTitle, W / 2, y, 16, true, "0 0 0");

  // ── 2-COLUMN CLIENT & INVOICE METADATA ──
  y -= 26;
  let leftY = y;
  const drawMetaRow = (
    xLabel: number,
    xColon: number,
    xVal: number,
    rowY: number,
    label: string,
    value: string
  ) => {
    drawText(label, xLabel, rowY, 8.6, true, "0.08 0.08 0.08");
    drawText(":", xColon, rowY, 8.6, false, "0.08 0.08 0.08");
    drawText(value, xVal, rowY, 8.6, false, "0.18 0.18 0.18");
  };

  drawMetaRow(M, M + 72, M + 80, leftY, "Client Name", inv.buyerInstitution);
  leftY -= 14;
  if (snap.legalBillingName) {
    drawMetaRow(M, M + 72, M + 80, leftY, "Legal Name", snap.legalBillingName);
    leftY -= 14;
  }
  drawMetaRow(M, M + 72, M + 80, leftY, "Contact", inv.buyerName);
  leftY -= 14;
  if (inv.buyerPhone) {
    drawMetaRow(M, M + 72, M + 80, leftY, "Mobile", inv.buyerPhone);
    leftY -= 14;
  }
  drawMetaRow(M, M + 72, M + 80, leftY, "Email", inv.buyerEmail);
  leftY -= 14;
  const addrStr = [
    snap.billingAddress,
    [snap.billingState, snap.billingPinCode].filter(Boolean).join(" - "),
  ]
    .filter(Boolean)
    .join(", ");
  if (addrStr) {
    drawMetaRow(M, M + 72, M + 80, leftY, "Address", addrStr.slice(0, 44));
    leftY -= 14;
  }
  if (snap.buyerGstin) {
    drawMetaRow(M, M + 72, M + 80, leftY, "GSTIN", snap.buyerGstin);
    leftY -= 14;
  }
  if (snap.poNumber) {
    drawMetaRow(
      M,
      M + 72,
      M + 80,
      leftY,
      "PO No",
      `${snap.poNumber}${snap.poDate ? ` (${fmtDate(snap.poDate)})` : ""}`
    );
    leftY -= 14;
  }

  let rightY = y;
  const rxL = W - M - 188;
  const rxC = rxL + 70;
  const rxV = rxC + 8;
  drawMetaRow(rxL, rxC, rxV, rightY, "Invoice No", inv.invoiceNumber);
  rightY -= 14;
  drawMetaRow(rxL, rxC, rxV, rightY, "Invoice Date", fmtDate(inv.issueDate));
  rightY -= 14;
  drawMetaRow(rxL, rxC, rxV, rightY, "Due Date", fmtDate(inv.dueDate));
  rightY -= 14;
  drawMetaRow(rxL, rxC, rxV, rightY, "Order ID", inv.orderSid);
  rightY -= 14;
  if (snap.quotationNumber) {
    drawMetaRow(rxL, rxC, rxV, rightY, "Quotation No", snap.quotationNumber);
    rightY -= 14;
  }
  drawMetaRow(
    rxL,
    rxC,
    rxV,
    rightY,
    "Status",
    displayStatus
  );
  rightY -= 14;

  y = Math.min(leftY, rightY) - 10;

  // ── SOLID BLACK TABLE HEADER (matches reference screenshot!) ──
  const colX = {
    sno: M + 10,
    service: M + 48,
    sac: M + 272,
    cycle: M + 322,
    rate: M + 408,
    qty: M + 444,
    amount: W - M - 10,
  };
  drawRectFill(M, y - 22, CW, 24, "0 0 0");
  drawText("S No", colX.sno, y - 13, 8.6, true, "1 1 1");
  drawText("Services", colX.service, y - 13, 8.6, true, "1 1 1");
  drawText("SAC", colX.sac, y - 13, 8.6, true, "1 1 1");
  drawText("Cycle", colX.cycle, y - 13, 8.6, true, "1 1 1");
  drawRightText("Rate", colX.rate, y - 13, 8.6, true, "1 1 1");
  drawCenterText("Qty", colX.qty, y - 13, 8.6, true, "1 1 1");
  drawRightText("Amount", colX.amount, y - 13, 8.6, true, "1 1 1");

  // Row 1: Plan Subscription
  y -= 42;
  drawText("1", colX.sno + 4, y, 8.8, false);
  drawText(
    `${snap.planName || "Standard"} Plan Subscription`,
    colX.service,
    y,
    9,
    true
  );
  drawText(
    totals.gstEnabled ? snap.sacCode || seller.sacCode : "-",
    colX.sac,
    y,
    8.5,
    false
  );
  drawText(snap.billingCycle || "Yearly", colX.cycle, y, 8.5, false);
  drawRightText(
    Number(totals.listPriceInr).toLocaleString("en-US"),
    colX.rate,
    y,
    8.6,
    false
  );
  drawCenterText("1", colX.qty, y, 8.6, false);
  drawRightText(fmtRs(totals.listPriceInr), colX.amount, y, 8.6, false);

  const limits = snap.limits;
  if (limits) {
    const limText = `Term: ${fmtDate(inv.termStartsAt)} to ${fmtDate(inv.termEndsAt)} | Inst: ${limits.maxInstitutes === -1 ? "Unlim." : limits.maxInstitutes}, Depts: ${limits.maxDepartments === -1 ? "Unlim." : limits.maxDepartments}, Students: ${limits.maxStudents === -1 ? "Unlim." : limits.maxStudents}, Mentors: ${limits.maxMentors === -1 ? "Unlim." : limits.maxMentors}`;
    drawText(limText, colX.service, y - 12, 7.1, false, "0.40 0.40 0.40");
  }

  let rowBottom = y - 22;
  const features = snap ? getIncludedFeatureLabels(snap) : { mentora: [], ai: [] };
  const includedNames = [...features.mentora, ...features.ai]
    .filter((f) => f.included)
    .map((f) => f.label);
  if (includedNames.length > 0) {
    const fline = wrapText(`Includes: ${includedNames.join(", ")}`, 54)[0];
    if (fline) {
      drawText(fline, colX.service, rowBottom, 6.9, false, "0.44 0.44 0.44");
      rowBottom -= 10;
    }
  }
  drawLine(M, rowBottom - 4, W - M, rowBottom - 4, 0.5, "0.86 0.86 0.86");
  y = rowBottom - 6;

  // Row 2: Negotiated Discount (if applicable)
  if (totals.discountInr > 0) {
    y -= 18;
    drawText("2", colX.sno + 4, y, 8.8, false);
    drawText("Negotiated Deal Discount", colX.service, y, 8.8, false, "0.08 0.45 0.22");
    drawText("-", colX.sac, y, 8.5, false);
    drawText("-", colX.cycle, y, 8.5, false);
    drawRightText(`-${totals.discountInr.toLocaleString("en-US")}`, colX.rate, y, 8.6, false, "0.08 0.45 0.22");
    drawCenterText("1", colX.qty, y, 8.6, false);
    drawRightText(`- ${fmtRs(totals.discountInr)}`, colX.amount, y, 8.6, false, "0.08 0.45 0.22");
    drawLine(M, y - 8, W - M, y - 8, 0.5, "0.86 0.86 0.86");
    y -= 10;
  }

  // ── RIGHT-ALIGNED SUMMARY BLOCK (colon-aligned like screenshot!) ──
  const sumLabelRight = W - M - 135;
  const sumColon = W - M - 120;
  const addSummary = (
    label: string,
    value: string,
    bold = false,
    color = "0.10 0.10 0.10"
  ) => {
    y -= 16;
    drawRightText(label, sumLabelRight, y, 8.8, bold, color);
    drawText(":", sumColon, y, 8.8, bold, color);
    drawRightText(value, colX.amount, y, 9, bold, color);
  };

  addSummary("Sub Total", fmtRs(totals.taxableInr));
  if (totals.gstEnabled) {
    if (totals.supplyType === "INTRA_STATE") {
      addSummary(`CGST @ ${totals.gstRatePercent / 2}%`, fmtRs(totals.cgstInr));
      addSummary(`SGST @ ${totals.gstRatePercent / 2}%`, fmtRs(totals.sgstInr));
    } else {
      addSummary(`IGST @ ${totals.gstRatePercent}%`, fmtRs(totals.igstInr));
    }
    addSummary(`GST @ ${totals.gstRatePercent}%`, fmtRs(totals.taxTotalInr));
  }
  if (totals.tdsInr > 0) {
    addSummary("TDS Deducted", `- ${fmtRs(totals.tdsInr)}`, false, "0.18 0.33 0.72");
  }
  const netInvoiceTotalInr = Math.max(0, totals.grandTotalInr - totals.tdsInr);
  addSummary("Invoice Total", fmtRs(netInvoiceTotalInr), true, "0 0 0");

  // ── BOX 1: AMOUNT IN WORDS ──
  y -= 28;
  drawRectStroke(M, y, CW, 24, 0.75, "0.25 0.25 0.25");
  drawText(
    "Amount in Words:",
    M + 8,
    y + 8,
    8.6,
    true,
    "0 0 0"
  );
  drawText(
    amountInWordsInr(netInvoiceTotalInr),
    M + 88,
    y + 8,
    8.5,
    false,
    "0.15 0.15 0.15"
  );

  // ── BOX 2: PAYMENT DETAILS (UPI / Bank / Verified Receipts) ──
  const payLines: Array<{ label: string; value: string }> = [];
  if (seller.bankAccountHolder)
    payLines.push({ label: "Account Holder", value: seller.bankAccountHolder });
  if (seller.bankName)
    payLines.push({
      label: "Bank Name",
      value: `${seller.bankName}${seller.bankBranch ? `, ${seller.bankBranch}` : ""}`,
    });
  if (seller.bankAccountNumber)
    payLines.push({
      label: "A/C & IFSC",
      value: `${seller.bankAccountNumber}${seller.bankIfsc ? `  |  IFSC: ${seller.bankIfsc}` : ""}`,
    });
  if (seller.upiId) payLines.push({ label: "UPI ID", value: seller.upiId });
  if (seller.chequePayableName)
    payLines.push({ label: "Cheque Payable", value: seller.chequePayableName });
  if (inv.verifiedPayments.length > 0) {
    const vp = inv.verifiedPayments[0];
    payLines.push({
      label: "Verified Receipt",
      value: `${vp.receiptNumber || "Verified"} (${vp.method}${vp.reference ? `, Ref: ${vp.reference}` : ""}) - ${fmtRs(vp.amountMinor / 100)}`,
    });
  }
  if (inv.paymentInstructions && payLines.length < 4) {
    payLines.push({ label: "Instructions", value: inv.paymentInstructions.slice(0, 72) });
  }
  if (payLines.length === 0) {
    payLines.push({
      label: "Payment Mode",
      value: "NEFT / RTGS / UPI / Cheque (quote invoice number as reference)",
    });
  }

  const payBoxH = 26 + payLines.length * 13;
  y -= payBoxH + 10;
  drawRectStroke(M, y, CW, payBoxH, 0.75, "0.25 0.25 0.25");
  drawCenterText(
    "Payment Details:",
    W / 2,
    y + payBoxH - 16,
    9.2,
    true,
    "0 0 0"
  );
  let py = y + payBoxH - 30;
  for (const pl of payLines) {
    drawText(pl.label, W / 2 - 125, py, 8, true, "0.10 0.10 0.10");
    drawText(":", W / 2 - 42, py, 8, false, "0.10 0.10 0.10");
    drawText(pl.value, W / 2 - 34, py, 8, false, "0.20 0.20 0.20");
    py -= 13;
  }

  // ── BOX 3: 2-COLUMN TERMS & CONDITIONS (left) + SIGNATORY (right) ──
  const splitX = M + Math.round(CW * 0.62);
  const termsTopY = y - 12;
  const termsBoxH = Math.max(150, termsTopY - 56);
  const termsBottomY = termsTopY - termsBoxH;

  drawRectStroke(M, termsBottomY, CW, termsBoxH, 0.75, "0.25 0.25 0.25");
  drawLine(splitX, termsBottomY, splitX, termsTopY, 0.75, "0.25 0.25 0.25");

  drawText("Terms and Conditions", M + 8, termsTopY - 14, 9.2, true, "0 0 0");
  let ty = termsTopY - 27;
  for (const clause of INVOICE_TERMS_AND_CONDITIONS) {
    if (ty < termsBottomY + 10) break;
    for (const line of wrapText(`• ${clause}`, 76)) {
      if (ty < termsBottomY + 10) break;
      drawText(line.replace("•", "-"), M + 8, ty, 6.9, false, "0.20 0.20 0.20");
      ty -= 9.2;
    }
  }

  // Right signature pane
  const sigCenterX = splitX + (W - M - splitX) / 2;
  drawLine(sigCenterX - 60, termsBottomY + 38, sigCenterX + 60, termsBottomY + 38, 0.6, "0.45 0.45 0.45");
  drawCenterText("Authorized Signatory", sigCenterX, termsBottomY + 26, 7.6, false, "0.35 0.35 0.35");
  drawRightText(`For ${companyTitle}`, W - M - 8, termsBottomY + 10, 8.2, true, "0.10 0.10 0.10");

  // ── CENTERED THANK YOU FOOTER ──
  drawCenterText("Thank You", W / 2, Math.max(22, termsBottomY - 20), 9.5, false, "0.15 0.15 0.15");

  const streamContent = cmds.join("\n");
  const streamLen = Buffer.byteLength(streamContent, "utf8");

  // Build PDF 1.4 binary with optional embedded JPEG logo XObject
  const chunks: Buffer[] = [];
  let offset = 0;
  const pushStr = (s: string) => {
    const b = Buffer.from(s, "utf8");
    chunks.push(b);
    offset += b.length;
  };
  const pushBuf = (b: Buffer) => {
    chunks.push(b);
    offset += b.length;
  };

  pushStr("%PDF-1.4\n");
  const offsets: number[] = [0];

  const resourcesDict = logo
    ? `<< /Font << /F1 4 0 R /F2 5 0 R >> /XObject << /Im1 7 0 R >> >>`
    : `<< /Font << /F1 4 0 R /F2 5 0 R >> >>`;

  const textObjects: string[] = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n`,
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources ${resourcesDict} /Contents 6 0 R >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
    `5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`,
    `6 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  for (const obj of textObjects) {
    offsets.push(offset);
    pushStr(obj);
  }

  if (logo) {
    offsets.push(offset);
    pushStr(
      `7 0 obj\n<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.data.length} >>\nstream\n`
    );
    pushBuf(logo.data);
    pushStr(`\nendstream\nendobj\n`);
  }

  const totalObjects = offsets.length - 1;
  const xrefOffset = offset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr(`0000000000 65535 f \n`);
  for (let i = 1; i <= totalObjects; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  return Buffer.concat(chunks);
}

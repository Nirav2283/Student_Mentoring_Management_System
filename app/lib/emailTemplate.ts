import fs from "fs";
import path from "path";

const LOGO_CID = "mentora-logo";

function getPublicLogoUrl(): string | null {
  const webUrl = process.env.WEB_URL?.trim();
  if (!webUrl || !webUrl.startsWith("https://")) {
    return null;
  }
  try {
    const parsed = new URL(webUrl);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return null;
    }
    return `${webUrl.replace(/\/+$/, "")}/Mentora.png`;
  } catch {
    return null;
  }
}

/**
 * In production (HTTPS WEB_URL), uses a hosted image URL with no attachment
 * so mail clients do not display an attachment pill.
 * Falls back to an inline CID attachment on localhost so the logo still renders.
 */
export function getMentoraLogoAttachment() {
  if (getPublicLogoUrl()) {
    return [];
  }
  const logoPath = path.join(process.cwd(), "public", "Mentora.png");
  if (!fs.existsSync(logoPath)) {
    return [];
  }
  return [
    {
      filename: "Mentora.png",
      path: logoPath,
      cid: LOGO_CID,
      contentDisposition: "inline" as const,
    },
  ];
}

export function escapeEmailHtml(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Clean, minimal, left-aligned Mentora email wrapper.
 * Uses inline styles only for email client compatibility.
 */
export function mentoraEmailTemplate({
  preheader = "",
  body,
  footerNote = "If you didn't expect this email, you can safely ignore it.",
}: {
  preheader?: string;
  body: string;
  footerNote?: string;
}) {
  const logoSrc = getPublicLogoUrl() ?? `cid:${LOGO_CID}`;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Mentora</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td { font-family: Arial, sans-serif !important; }
  </style>
  <![endif]-->
</head>
<body style="margin:0; padding:0; background-color:#ffffff; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif; color:#1d1c1d; -webkit-font-smoothing:antialiased;">
  <div style="display:none; max-height:0; overflow:hidden; mso-hide:all;">${escapeEmailHtml(preheader)}</div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ffffff; padding:32px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="max-width:560px; width:100%; text-align:left;">

          <!-- Logo Header -->
          <tr>
            <td style="padding-bottom:28px;">
              <img src="${logoSrc}" height="32" alt="Mentora" style="display:block; height:32px; width:auto; border:0;" />
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:0;">
              ${body}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding-top:28px;">
              <div style="border-top:1px solid #e5e7eb; padding-top:20px;">
                <p style="margin:0 0 6px; font-size:13px; color:#6b7280; line-height:1.5;">
                  ${escapeEmailHtml(footerNote)}
                </p>
                <p style="margin:0; font-size:12px; color:#9ca3af;">
                  © ${new Date().getFullYear()} Mentora. All rights reserved.
                </p>
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Renders a square CTA button in Mentora yellow */
export function mentoraButton(href: string, label: string) {
  const logoSrc = getPublicLogoUrl() ?? `cid:${LOGO_CID}`;

  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0;">
      <tr>
        <td style="background-color:#f5c518; border-radius:0; text-align:center;">
          <a href="${href}" target="_blank" style="display:inline-block; padding:12px 26px; font-size:15px; font-weight:700; color:#1a1a1a; text-decoration:none; border-radius:0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
            ${label}
          </a>
        </td>
      </tr>
    </table>`;
}

/** Renders a clean left-accented info block */
export function mentoraInfoBox(content: string) {
  const logoSrc = getPublicLogoUrl() ?? `cid:${LOGO_CID}`;

  return `
    <div style="background-color:#fafafa; border:1px solid #e5e7eb; border-left:3px solid #f5c518; padding:18px 20px; margin:22px 0;">
      ${content}
    </div>`;
}

/** Renders a label + value pair inside an info box */
export function mentoraField(label: string, value: string) {
  const logoSrc = getPublicLogoUrl() ?? `cid:${LOGO_CID}`;

  return `
    <div style="margin-bottom:12px;">
      <div style="font-size:11px; color:#6b7280; text-transform:uppercase; letter-spacing:0.06em; font-weight:700; margin-bottom:2px;">${label}</div>
      <div style="font-size:15px; color:#1a1a1a; font-weight:600; font-family:'Consolas','Monaco',monospace;">${value}</div>
    </div>`;
}

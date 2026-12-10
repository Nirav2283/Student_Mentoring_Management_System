import nodemailer from "nodemailer";
import {
  mentoraEmailTemplate,
  mentoraButton,
  getMentoraLogoAttachment,
  escapeEmailHtml,
} from "./emailTemplate";

function createTransporter() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

export async function sendAdminWelcomeEmail(
  email: string,
  name: string,
  collegeName: string,
  token: string
) {
  const verificationUrl = `${process.env.WEB_URL}/api/auth/verify-email?token=${token}`;
  const transporter = createTransporter();
  const safeName = escapeEmailHtml(name);
  const safeCollege = escapeEmailHtml(collegeName);

  const htmlContent = mentoraEmailTemplate({
    preheader: `Confirm your email address to get started on Mentora.`,
    footerNote:
      "If you didn't request this email, there's nothing to worry about — you can safely ignore it.",
    body: `
      <h1 style="margin:0 0 14px; font-size:28px; font-weight:800; color:#1d1c1d; line-height:1.25; letter-spacing:-0.4px;">
        Confirm your email address to get started on Mentora
      </h1>
      <p style="margin:0 0 16px; font-size:15px; color:#374151; line-height:1.6;">
        Hi <strong style="color:#1a1a1a;">${safeName}</strong>, once you confirm <strong style="color:#1a1a1a;">${escapeEmailHtml(email)}</strong>, your administrator account for <strong style="color:#1a1a1a;">${safeCollege}</strong> will be ready to use.
      </p>
      <p style="margin:0 0 6px; font-size:14px; color:#4b5563; line-height:1.6;">
        Click the button below to verify your email address (this link expires in 1 hour):
      </p>

      ${mentoraButton(verificationUrl, "Confirm Email Address")}

      <p style="margin:12px 0 0; font-size:12px; color:#6b7280; word-break:break-all; line-height:1.5;">
        If the button doesn't work, copy and paste this link into your browser:<br />
        <a href="${verificationUrl}" style="color:#1a1a1a; text-decoration:underline;">${verificationUrl}</a>
      </p>
    `,
  });

  const mailOptions = {
    from: `"Mentora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Confirm your Mentora email address",
    html: htmlContent,
    attachments: getMentoraLogoAttachment(),
  };

  try {
    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error("Error sending admin welcome email:", error);
  }
}

export async function sendGoogleAdminWelcomeEmail(
  email: string,
  name: string,
  collegeName: string,
  baseUrl?: string
) {
  const appUrl = (baseUrl || process.env.WEB_URL || "").replace(/\/+$/, "");
  const dashboardUrl = `${appUrl}/admin/dashboard`;
  const transporter = createTransporter();
  const safeName = escapeEmailHtml(name);
  const safeCollege = escapeEmailHtml(collegeName);

  const htmlContent = mentoraEmailTemplate({
    preheader: `Your Mentora administrator account for ${collegeName} is ready.`,
    footerNote:
      "You received this email because your institution's admin account was created using Google Sign-In.",
    body: `
      <h1 style="margin:0 0 14px; font-size:28px; font-weight:800; color:#1d1c1d; line-height:1.25; letter-spacing:-0.4px;">
        Your Mentora admin account is ready
      </h1>
      <p style="margin:0 0 16px; font-size:15px; color:#374151; line-height:1.6;">
        Hi <strong style="color:#1a1a1a;">${safeName}</strong>, your administrator account for <strong style="color:#1a1a1a;">${safeCollege}</strong> has been created with Google Sign-In (<strong style="color:#1a1a1a;">${escapeEmailHtml(email)}</strong>).
      </p>
      <p style="margin:0 0 6px; font-size:14px; color:#4b5563; line-height:1.6;">
        Your email is already verified. Open your dashboard to onboard students, add mentors, and manage sessions:
      </p>

      ${mentoraButton(dashboardUrl, "Open Admin Dashboard")}
    `,
  });

  const mailOptions = {
    from: `"Mentora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Welcome to Mentora — Your Admin Account Is Ready",
    html: htmlContent,
    attachments: getMentoraLogoAttachment(),
  };

  try {
    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error("Error sending Google admin welcome email:", error);
  }
}

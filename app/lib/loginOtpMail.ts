import nodemailer from "nodemailer";
import {
  escapeEmailHtml,
  getMentoraLogoAttachment,
  mentoraButton,
  mentoraEmailTemplate,
  mentoraInfoBox,
} from "./emailTemplate";

function createTransporter() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  if (!user || !pass) {
    return null;
  }
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

export async function sendLoginOtpEmail(
  email: string,
  name: string,
  otp: string
): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    throw new Error("EMAIL_USER or EMAIL_PASS is not configured.");
  }

  const safeName = escapeEmailHtml(name);
  const safeOtp = escapeEmailHtml(otp);

  const htmlContent = mentoraEmailTemplate({
    preheader: `Your Mentora sign-in code is ${otp}. Valid for 5 minutes.`,
    body: `
      <h1 style="margin:0 0 14px; font-size:24px; font-weight:700; color:#1d1c1d; line-height:1.25; letter-spacing:-0.02em;">
        Your Mentora Sign-In Code
      </h1>
      <p style="margin:0 0 20px; font-size:15px; color:#1d1c1d; line-height:1.6;">
        Hi ${safeName}, use the 6-digit verification code below to sign in to your Mentora account:
      </p>

      ${mentoraInfoBox(`
        <div style="font-size:11px; font-weight:700; color:#616061; text-transform:uppercase; letter-spacing:0.08em; margin-bottom:6px;">
          One-Time Passcode
        </div>
        <div style="font-size:32px; font-weight:800; letter-spacing:8px; color:#1d1c1d; font-family:'Courier New',Courier,monospace;">
          ${safeOtp}
        </div>
      `)}

      <p style="margin:18px 0 0; font-size:14px; color:#616061; line-height:1.5;">
        This code expires in <strong>5 minutes</strong> and can only be used once.
      </p>
    `,
    footerNote:
      "If you did not request this sign-in code, you can safely ignore this email.",
  });

  await transporter.sendMail({
    from: `"Mentora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: `${otp} is your Mentora sign-in code`,
    html: htmlContent,
    attachments: getMentoraLogoAttachment(),
  });
}

export async function sendUserInviteEmail(
  email: string,
  name: string,
  role: "STUDENT" | "MENTOR",
  collegeName: string,
  loginUrl: string
): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    return;
  }

  const safeName = escapeEmailHtml(name);
  const safeCollege = escapeEmailHtml(collegeName);
  const roleLabel = role === "MENTOR" ? "mentor" : "student";

  const htmlContent = mentoraEmailTemplate({
    preheader: `You have been invited to Mentora at ${collegeName}.`,
    body: `
      <h1 style="margin:0 0 14px; font-size:24px; font-weight:700; color:#1d1c1d; line-height:1.25; letter-spacing:-0.02em;">
        Welcome to Mentora, ${safeName}
      </h1>
      <p style="margin:0 0 18px; font-size:15px; color:#1d1c1d; line-height:1.6;">
        Your ${roleLabel} account at <strong>${safeCollege}</strong> is ready. You can sign in anytime using <strong>Continue with Google</strong> or a one-time <strong>Email OTP</strong>—no password required.
      </p>

      ${mentoraButton(loginUrl, "Sign In to Mentora")}
    `,
    footerNote:
      "Use your registered college email address to sign in via Google or Email OTP.",
  });

  await transporter.sendMail({
    from: `"Mentora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: `You're invited to Mentora (${collegeName})`,
    html: htmlContent,
    attachments: getMentoraLogoAttachment(),
  });
}

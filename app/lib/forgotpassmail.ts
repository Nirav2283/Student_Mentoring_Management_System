import nodemailer from "nodemailer";
import {
  escapeEmailHtml,
  getMentoraLogoAttachment,
  mentoraButton,
  mentoraEmailTemplate,
} from "./emailTemplate";

export const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendResetEmail = async (email: string, link: string) => {
  const safeLink = escapeEmailHtml(link);

  const htmlContent = mentoraEmailTemplate({
    preheader: "You requested a password reset for your Mentora account.",
    body: `
      <h1 style="margin:0 0 16px; font-size:26px; font-weight:700; color:#1d1c1d; line-height:1.25; letter-spacing:-0.02em;">
        Reset your Mentora password
      </h1>
      <p style="margin:0 0 20px; font-size:15px; color:#1d1c1d; line-height:1.6;">
        We received a request to reset the password for your Mentora account. Click the button below to choose a new password.
      </p>

      ${mentoraButton(link, "Reset Password")}

      <p style="margin:20px 0 0; font-size:14px; color:#616061; line-height:1.5;">
        This link will expire in <strong>15 minutes</strong>.
      </p>
      <p style="margin:12px 0 0; font-size:12px; color:#6b7280; line-height:1.5; word-break:break-all;">
        If the button doesn't work, copy this link into your browser:
        <a href="${safeLink}" style="color:#1264a3;">${safeLink}</a>
      </p>
    `,
    footerNote:
      "If you didn't request a password reset, there's nothing to worry about — you can safely ignore this email.",
  });

  await transporter.sendMail({
    from: `"Mentora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Reset Your Mentora Password",
    html: htmlContent,
    attachments: getMentoraLogoAttachment(),
  });
};
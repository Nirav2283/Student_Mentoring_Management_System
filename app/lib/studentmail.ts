import nodemailer from "nodemailer";
import {
  escapeEmailHtml,
  getMentoraLogoAttachment,
  mentoraEmailTemplate,
  mentoraInfoBox,
  mentoraField,
} from "./emailTemplate";

export async function sendStudentEmail(
  studentname: string,
  password: string,
  email: string
) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const safeName = escapeEmailHtml(studentname);
  const safeEmail = escapeEmailHtml(email);
  const safePassword = escapeEmailHtml(password);

  const htmlContent = mentoraEmailTemplate({
    preheader: `Welcome to Mentora, ${studentname}! Your student account is ready.`,
    body: `
      <h1 style="margin:0 0 16px; font-size:26px; font-weight:700; color:#1d1c1d; line-height:1.25; letter-spacing:-0.02em;">
        Welcome to Mentora, ${safeName}
      </h1>
      <p style="margin:0 0 20px; font-size:15px; color:#1d1c1d; line-height:1.6;">
        Your student account has been created. You can now sign in to your institution's Mentora portal and begin your mentorship journey.
      </p>

      ${mentoraInfoBox(`
        ${mentoraField("Login Email", safeEmail)}
        ${mentoraField("Temporary Password", safePassword)}
      `)}
    `,
    footerNote:
      "Please change your password after your first login. Use these credentials to sign in at your institution's Mentora portal.",
  });

  const mailOptions = {
    from: `"Mentora" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Your Mentora Student Account is Ready",
    html: htmlContent,
    attachments: getMentoraLogoAttachment(),
  };

  try {
    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error("Error sending student welcome email:", error);
    throw error;
  }
}
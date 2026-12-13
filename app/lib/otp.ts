import crypto from "crypto";

export const OTP_LENGTH = 6;
export const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;

function getOtpKey(): string {
  return (
    process.env.OTP_SECRET ||
    process.env.JWT_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    process.env.EMAIL_PASS ||
    "mentora-otp-hmac-key"
  );
}

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtpCode(email: string, otp: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  return crypto
    .createHmac("sha256", getOtpKey())
    .update(`${normalizedEmail}:${otp.trim()}`)
    .digest("hex");
}

export function verifyOtpHash(
  email: string,
  otp: string,
  expectedHash: string
): boolean {
  const actualHash = hashOtpCode(email, otp);
  const actualBuf = Buffer.from(actualHash, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

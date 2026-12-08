import crypto from "crypto";

export function isValidEmail(email) {
  if (typeof email !== "string") return false;
  // Simple, practical regex for email validation (not RFC-perfect)
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.trim());
}

export function shouldExposeDevelopmentOtp(env = process.env) {
  return env.NODE_ENV === "development" && env.EXPOSE_DEVELOPMENT_OTP === "true";
}

export function generateNumericOtp({ digits = 6 } = {}) {
  const d = Number(digits);
  if (!Number.isInteger(d) || d < 4 || d > 8) {
    throw new Error("digits must be between 4 and 8");
  }

  const max = 10 ** d;
  const otp = crypto.randomInt(0, max).toString().padStart(d, "0");
  return otp;
}

export function hashOtp(otp) {
  if (typeof otp !== "string" || otp.length === 0) {
    throw new Error("otp must be a non-empty string");
  }

  const secret = process.env.OTP_HASH_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("OTP hashing secret is not configured");
  }

  return crypto.createHmac("sha256", secret).update(otp).digest("hex");
}

export function compareOtp({ otp, otpHash }) {
  try {
    if (typeof otp !== "string" || otp.length === 0) {
      return false;
    }
    if (typeof otpHash !== "string" || !/^[a-f\d]{64}$/i.test(otpHash)) {
      return false;
    }

    const trimmedOtp = otp.trim();
    const candidateHash = hashOtp(trimmedOtp);
    return crypto.timingSafeEqual(
      Buffer.from(candidateHash, "hex"),
      Buffer.from(otpHash, "hex")
    );
  } catch {
    return false;
  }
}


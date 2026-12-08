import User from "../models/user.model.js";
import OtpRegistration from "../models/otp.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { generateNumericOtp, hashOtp, isValidEmail } from "../utils/otp.js";
import { consumeOtp } from "../utils/otpRegistration.js";
import { ValidationError } from "../utils/errors.js";
import { sendMail } from "../utils/email.js";
import { hashPassword } from "../utils/password.js";

const PASSWORD_RESET_OTP_TTL_MS = 10 * 60 * 1000;

export const sendForgotPasswordOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email || typeof email !== "string") {
    throw new ValidationError("Email is required");
  }
  if (!isValidEmail(email)) {
    throw new ValidationError("Invalid email address");
  }

  // Normalize email to lowercase
  const normalizedEmail = email.toLowerCase().trim();

  // Do not leak whether email exists
  const user = await User.findOne({ email: normalizedEmail });

  if (user) {
    const otp = generateNumericOtp({ digits: 6 });
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_OTP_TTL_MS);

    await OtpRegistration.findOneAndUpdate(
      { email: normalizedEmail },
      {
        email: normalizedEmail,
        otpHash,
        name: user.name || "",
        passwordHash: user.password, // keep existing password hash
        role: user.role || "patient",
        failedAttempts: 0,
        expiresAt,
      },
      { upsert: true, new: true }
    );

    // Send OTP email asynchronously (non-blocking)
    sendMail({
      to: normalizedEmail,
      subject: "MediQueue password reset OTP",
      text: `Your MediQueue password reset OTP is: ${otp}\n\nThis OTP expires in 10 minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2>Password Reset OTP</h2>
          <p>Your MediQueue password reset OTP is:</p>
          <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">${otp}</p>
          <p>This OTP expires in 10 minutes.</p>
        </div>
      `,
    }).catch(() => {
      console.error("Password reset OTP email delivery failed");
      // Log but don't block password reset request
    });
  }

  res.status(200).json({
    success: true,
    message: "If an account exists for that email, an OTP has been sent.",
  });
});

export const verifyForgotPasswordOtp = asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;

  if (!email || typeof email !== "string") throw new ValidationError("Email is required");
  if (!isValidEmail(email)) throw new ValidationError("Invalid email address");
  if (!otp || typeof otp !== "string") throw new ValidationError("OTP is required");
  if (!newPassword || typeof newPassword !== "string") throw new ValidationError("New password is required");

  // Normalize email to lowercase
  const normalizedEmail = email.toLowerCase().trim();

  await consumeOtp({ email: normalizedEmail, otp });

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    // Should not happen, but avoid leaking
    throw new ValidationError("OTP verification failed");
  }

  const passwordHash = await hashPassword(newPassword);

  user.password = passwordHash;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.suspiciousActivityCount = 0;

  user.refreshTokenHash = null;
  user.refreshTokenExpiresAt = null;
  user.refreshTokenRotatedAt = null;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  res.status(200).json({
    success: true,
    message: "Password reset successful",
  });
});


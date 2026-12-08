import User from "../models/user.model.js";
import Patient from "../models/patient.model.js";
import Doctor from "../models/docter.model.js";
import jwt from "jsonwebtoken";
import dns from "dns";
import crypto from "crypto";
import {
  generateAccessToken,
  generateRefreshToken,
} from "../utils/generateToken.js";
import { sendMail } from "../utils/email.js";
import OtpRegistration from "../models/otp.model.js";
import {
  generateNumericOtp,
  hashOtp,
  isValidEmail,
  shouldExposeDevelopmentOtp,
} from "../utils/otp.js";
import { consumeOtp } from "../utils/otpRegistration.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  ConflictError,
  UnauthorizedError,
  ValidationError,
} from "../utils/errors.js";
import { hashPassword, verifyPassword } from "../utils/password.js";

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_WINDOW_MS = 15 * 60 * 1000;
const SUSPICIOUS_ACTIVITY_LOCK_WINDOW_MS = 30 * 60 * 1000;
const LOGIN_LOCKOUT_ENABLED = process.env.NODE_ENV !== "development";
const PASSWORD_RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const ACCESS_TOKEN_COOKIE_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_TOKEN_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const REFRESH_CONCURRENCY_GRACE_MS = 5000;

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const getPasswordResetUrl = (token) => {
  const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")[0]
    .trim();
  return `${frontendUrl.replace(/\/$/, "")}/reset-password?token=${token}`;
};

const createPasswordResetToken = () => {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

  return {
    rawToken,
    hashedToken,
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
  };
};

const isAccountLocked = (user) => user?.lockUntil && new Date(user.lockUntil).getTime() > Date.now();

const setAccessTokenCookie = (res, accessToken) => {
  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: ACCESS_TOKEN_COOKIE_MAX_AGE_MS,
  });
};

const setRefreshTokenCookie = (res, refreshToken) => {
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: REFRESH_TOKEN_COOKIE_MAX_AGE_MS,
  });
};

const clearAuthCookies = (res) => {
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });
};

const persistRefreshToken = async (userId, refreshToken) => {
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        refreshTokenHash: hashToken(refreshToken),
        refreshTokenExpiresAt: new Date(Date.now() + REFRESH_TOKEN_COOKIE_MAX_AGE_MS),
      },
      $unset: {
        refreshTokenRotatedAt: 1,
      },
    }
  );
};

const clearRefreshSession = async (userId) => {
  await User.updateOne(
    { _id: userId },
    {
      $unset: {
        refreshTokenHash: 1,
        refreshTokenExpiresAt: 1,
        refreshTokenRotatedAt: 1,
      },
      $inc: {
        tokenVersion: 1,
      },
    }
  );
};

const lockAccountForSuspiciousActivity = async (userId) => {
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        lockUntil: new Date(Date.now() + SUSPICIOUS_ACTIVITY_LOCK_WINDOW_MS),
      },
      $inc: {
        suspiciousActivityCount: 1,
        tokenVersion: 1,
      },
      $unset: {
        refreshTokenHash: 1,
        refreshTokenExpiresAt: 1,
        refreshTokenRotatedAt: 1,
      },
    }
  );
};

const issueAuthTokens = async (userId, res) => {
  const user = await User.findById(userId).select("tokenVersion");
  if (!user) throw new UnauthorizedError("User not found");
  const accessToken = generateAccessToken(userId, user.tokenVersion);

  const refreshToken = generateRefreshToken(userId);

  await persistRefreshToken(userId, refreshToken);

  setAccessTokenCookie(res, accessToken);

  setRefreshTokenCookie(res, refreshToken);
};

const rotateRefreshToken = async (userId, previousRefreshToken, tokenVersion, res) => {
  const rotatedAt = new Date();
  const accessToken = generateAccessToken(userId, tokenVersion);
  const refreshToken = generateRefreshToken(userId);
  const result = await User.updateOne(
    {
      _id: userId,
      refreshTokenHash: hashToken(previousRefreshToken),
      refreshTokenExpiresAt: { $gt: rotatedAt },
    },
    {
      $set: {
        refreshTokenHash: hashToken(refreshToken),
        refreshTokenExpiresAt: new Date(rotatedAt.getTime() + REFRESH_TOKEN_COOKIE_MAX_AGE_MS),
        refreshTokenRotatedAt: rotatedAt,
      },
    }
  );

  if (result.matchedCount !== 1) return null;

  setAccessTokenCookie(res, accessToken);
  setRefreshTokenCookie(res, refreshToken);
  return true;
};

const resetLoginLock = async (userId) => {
  await User.updateOne(
    { _id: userId },
    {
      $set: { failedLoginAttempts: 0, lockUntil: null },
    }
  );
};

const registerFailedLoginAttempt = async (user) => {
  const failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
  const update = {
    failedLoginAttempts,
  };

  if (failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
    update.lockUntil = new Date(Date.now() + LOGIN_LOCK_WINDOW_MS);
  }

  await User.updateOne({ _id: user._id }, { $set: update });

  return update;
};


async function hasMailServerForDomain(email) {
  const domain = email.split("@")[1]?.trim().toLowerCase();
  if (!domain) return false;

  try {
    // If no MX records, domain likely won't accept mail.
    const mx = await dns.promises.resolveMx(domain);
    return Array.isArray(mx) && mx.length > 0;
  } catch {
    return false;
  }
}

// REGISTER (OTP-based, valid emails only)
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || typeof name !== "string") {
    throw new ValidationError("Name is required");
  }
  if (!email || typeof email !== "string") {
    throw new ValidationError("Email is required");
  }
  if (!isValidEmail(email)) {
    throw new ValidationError("Invalid email address");
  }
  if (!password || typeof password !== "string") {
    throw new ValidationError("Password is required");
  }

  // Normalize email to lowercase
  const normalizedEmail = email.toLowerCase().trim();

  // deny already registered users
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ConflictError("User already exists");
  }

  // Domain check: only send OTP if the domain has mail servers (MX records)
  const ok = await hasMailServerForDomain(normalizedEmail);
  if (!ok) {
    throw new ValidationError("Email domain not found. Please enter a valid email address.");
  }

  // Hash password for later account creation (after OTP verification)
  const passwordHash = await hashPassword(password);

  // Generate OTP and store hashed OTP
  const otp = generateNumericOtp({ digits: 6 });
  const otpHash = hashOtp(otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  await OtpRegistration.findOneAndUpdate(
    { email: normalizedEmail },
    {
      email: normalizedEmail,
      otpHash,
      name,
      passwordHash,
      role: "patient",
      failedAttempts: 0,
      expiresAt,
    },
    { upsert: true, new: true }
  );

  // Send OTP email - blocking to catch errors
  try {
    await sendMail({
      to: normalizedEmail,
      subject: "Your MediQueue OTP",
      text: `Hi ${name},\n\nYour OTP for MediQueue registration is: ${otp}\n\nThis OTP will expire in 10 minutes.\n\n— MediQueue Team`,
      html: `
          <h2>Welcome to MediQueue, ${name}!</h2>
          <p>Your OTP for registration is:</p>
          <h1 style="color: #007bff; font-size: 36px; letter-spacing: 5px;">${otp}</h1>
          <p>This OTP will expire in 10 minutes.</p>
          <p style="color: #666; font-size: 12px;">— MediQueue Team</p>
        `,
    });
  } catch (emailError) {
    console.error("Registration email delivery failed");
    throw emailError;
  }

  const response = {
    success: true,
    message: "OTP has been sent to your email. Please check your inbox and spam folder.",
    email,
  };

  if (shouldExposeDevelopmentOtp()) {
    response.otp = otp;
  }

  return res.status(200).json(response);
});



// LOGIN
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // check user
  const user = await User.findOne({ email });

  if (!user) {
    throw new UnauthorizedError("Invalid credentials");
  }

  if (LOGIN_LOCKOUT_ENABLED && isAccountLocked(user)) {
    throw new UnauthorizedError("Account is temporarily locked due to repeated failed login attempts. Please try again later.");
  }

  // compare password
  const isMatch = await verifyPassword(password, user.password);

  if (!isMatch) {
    if (LOGIN_LOCKOUT_ENABLED) {
      await registerFailedLoginAttempt(user);
    }
    throw new UnauthorizedError("Invalid credentials");
  }

  if (user.failedLoginAttempts || user.lockUntil) {
    await resetLoginLock(user._id);
  }

  // Generate access and refresh tokens
  await issueAuthTokens(user._id, res);

  res.status(200).json({
    success: true,
    message: "Login successful",
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});





// LOGOUT USER
export const logoutUser = asyncHandler(async (req, res) => {
  if (req.user?._id) {
    await clearRefreshSession(req.user._id);
  } else {
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (refreshToken) {
      try {
        const decoded = jwt.verify(
          refreshToken,
          process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET
        );
        if (decoded.type === "refresh" && decoded.id) {
          await clearRefreshSession(decoded.id);
        }
      } catch {
        // Ignore invalid refresh token during logout.
      }
    }
  }

  clearAuthCookies(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
});





export const verifyOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || typeof email !== "string") {
    throw new ValidationError("Email is required");
  }
  if (!isValidEmail(email)) {
    throw new ValidationError("Invalid email address");
  }
  if (!otp || typeof otp !== "string") {
    throw new ValidationError("OTP is required");
  }

  // Normalize email to lowercase
  const normalizedEmail = email.toLowerCase().trim();

  // Check if user already exists first (to avoid creating duplicate users)
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ConflictError("User already exists. Please log in.");
  }

  const otpRecord = await consumeOtp({ email: normalizedEmail, otp });

  const createOrReturnExistingUser = async () => {
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      if (otpRecord.role === "doctor") {
        const existingDoctor = await Doctor.findOne({ user: existingUser._id });
        if (!existingDoctor) {
          await Doctor.create({
            user: existingUser._id,
            status: "inactive",
            isAvailable: false,
            verificationStatus: "pending",
          });
        }
      } else {
        await Patient.updateOne(
          { user: existingUser._id },
          {
            $setOnInsert: {
              user: existingUser._id,
              age: 0,
              mobileNo: "",
              gender: "other",
              profilepic: "",
              medicalHistory: "",
              allergies: "",
              currentMedications: "",
              emergencyContact: {},
              insuranceDetails: {},
            },
          },
          { upsert: true }
        );
      }

      await issueAuthTokens(existingUser._id, res);

      return res.status(200).json({
        success: true,
        message: "OTP verified. Registration complete",
        user: {
          _id: existingUser._id,
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
        },
      });
    }

    return null;
  };

  const existingUserResponse = await createOrReturnExistingUser();
  if (existingUserResponse) {
    return;
  }

  try {
    // Create user based on the pending role
    const user = await User.create({
      name: otpRecord.name,
      email: normalizedEmail,
      password: otpRecord.passwordHash,
      role: otpRecord.role,
    });

    // Create associated profile
    if (otpRecord.role === "doctor") {
      await Doctor.create({
        user: user._id,
        status: "inactive",
        isAvailable: false,
        verificationStatus: "pending",
      });
    } else {
      await Patient.updateOne(
        { user: user._id },
        {
          $setOnInsert: {
            user: user._id,
            age: 0,
            mobileNo: "",
            gender: "other",
            profilepic: "",
            medicalHistory: "",
            allergies: "",
            currentMedications: "",
            emergencyContact: {},
            insuranceDetails: {},
          },
        },
        { upsert: true }
      );
    }

    await issueAuthTokens(user._id, res);

    return res.status(201).json({
      success: true,
      message: "OTP verified. Registration complete",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      const duplicateUser = await User.findOne({ email: normalizedEmail });
      if (duplicateUser) {
        if (otpRecord.role === "doctor") {
          const existingDoctor = await Doctor.findOne({ user: duplicateUser._id });
          if (!existingDoctor) {
            await Doctor.create({
              user: duplicateUser._id,
              status: "inactive",
              isAvailable: false,
              verificationStatus: "pending",
            });
          }
        } else {
          const existingPatient = await Patient.findOne({ user: duplicateUser._id });
          if (!existingPatient) {
            await Patient.create({ user: duplicateUser._id });
          }
        }

        await issueAuthTokens(duplicateUser._id, res);

        return res.status(200).json({
          success: true,
          message: "OTP verified. Registration complete",
          user: {
            _id: duplicateUser._id,
            name: duplicateUser.name,
            email: duplicateUser.email,
            role: duplicateUser.role,
          },
        });
      }
    }

    const recoveredUser = await User.findOne({ email: normalizedEmail });
    if (recoveredUser) {
      if (otpRecord.role === "doctor") {
        await Doctor.updateOne(
          { user: recoveredUser._id },
          {
            $setOnInsert: {
              user: recoveredUser._id,
              status: "inactive",
              isAvailable: false,
              verificationStatus: "pending",
            },
          },
          { upsert: true }
        );
      } else {
        await Patient.updateOne(
          { user: recoveredUser._id },
          {
            $setOnInsert: {
              user: recoveredUser._id,
              age: 0,
              mobileNo: "",
              gender: "other",
              profilepic: "",
              medicalHistory: "",
              allergies: "",
              currentMedications: "",
              emergencyContact: {},
              insuranceDetails: {},
            },
          },
          { upsert: true }
        );
      }

      await issueAuthTokens(recoveredUser._id, res);

      return res.status(200).json({
        success: true,
        message: "OTP verified. Registration complete",
        user: {
          _id: recoveredUser._id,
          name: recoveredUser.name,
          email: recoveredUser.email,
          role: recoveredUser.role,
        },
      });
    }

    console.error("User/profile creation failed after OTP verification");
    throw error;
  }
});


// REFRESH TOKEN
export const refreshTokenController = asyncHandler(async (req, res) => {
  let token;

  // Get refresh token from Bearer header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer ")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  // Get refresh token from cookies if not in header
  if (!token && req.cookies.refreshToken) {
    token = req.cookies.refreshToken;
  }

  if (!token) {
    throw new UnauthorizedError("No refresh token provided");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }

  if (decoded.type !== "refresh") {
    clearAuthCookies(res);
    throw new UnauthorizedError("Invalid refresh token");
  }

  const user = await User.findById(decoded.id).select(
    "refreshTokenHash refreshTokenExpiresAt refreshTokenRotatedAt tokenVersion name email role"
  );

  if (!user?.refreshTokenHash || !user?.refreshTokenExpiresAt) {
    clearAuthCookies(res);
    throw new UnauthorizedError("Refresh session not found");
  }

  if (new Date(user.refreshTokenExpiresAt).getTime() <= Date.now()) {
    await clearRefreshSession(decoded.id);
    clearAuthCookies(res);
    throw new UnauthorizedError("Refresh token expired");
  }

  if (user.refreshTokenHash !== hashToken(token)) {
    const rotatedAt = user.refreshTokenRotatedAt?.getTime();
    if (
      rotatedAt &&
      Date.now() >= rotatedAt &&
      Date.now() - rotatedAt <= REFRESH_CONCURRENCY_GRACE_MS
    ) {
      throw new ConflictError("Refresh token was already rotated. Retry with the latest session.");
    }

    await lockAccountForSuspiciousActivity(decoded.id);
    clearAuthCookies(res);
    throw new UnauthorizedError("Suspicious activity detected. Your account has been temporarily locked.");
  }

  const rotated = await rotateRefreshToken(decoded.id, token, user.tokenVersion ?? 0, res);
  if (!rotated) {
    throw new ConflictError("Refresh token was already rotated. Retry with the latest session.");
  }

  res.status(200).json({
    success: true,
    message: "Tokens refreshed successfully",
    refreshTokenExpiresAt: new Date(Date.now() + REFRESH_TOKEN_COOKIE_MAX_AGE_MS).toISOString(),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email });

  if (user) {
    const { rawToken, hashedToken, expiresAt } = createPasswordResetToken();
    const resetUrl = getPasswordResetUrl(rawToken);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordResetToken: hashedToken,
          passwordResetExpiresAt: expiresAt,
        },
      }
    );

    // Send email asynchronously (non-blocking)
    sendMail({
      to: user.email,
      subject: "Reset your MediQueue password",
      text: `Hello ${user.name},\n\nUse the link below to reset your MediQueue password:\n${resetUrl}\n\nThis link expires in 15 minutes.\n\nIf you did not request this, you can ignore this email.`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2>Reset your MediQueue password</h2>
          <p>Hello ${user.name},</p>
          <p>Click the button below to reset your password. This link expires in 15 minutes.</p>
          <p>
            <a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:6px;">
              Reset Password
            </a>
          </p>
          <p>If you did not request this, you can safely ignore this email.</p>
        </div>
      `,
    }).catch(() => {
      console.error("Password reset email delivery failed");
      // Log but don't block password reset request
    });
  }

  res.status(200).json({
    success: true,
    message: "If an account exists for that email, a password reset link has been sent.",
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;

  const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpiresAt: { $gt: new Date() },
  });

  if (!user) {
    throw new ValidationError("Password reset token is invalid or has expired");
  }

  const passwordHash = await hashPassword(password);

  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        password: passwordHash,
        failedLoginAttempts: 0,
        lockUntil: null,
        suspiciousActivityCount: 0,
      },
      $inc: {
        tokenVersion: 1,
      },
      $unset: {
        passwordResetToken: 1,
        passwordResetExpiresAt: 1,
        refreshTokenHash: 1,
        refreshTokenExpiresAt: 1,
        refreshTokenRotatedAt: 1,
      },
    }
  );

  res.status(200).json({
    success: true,
    message: "Password reset successful",
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select("+password");

  if (!user) {
    throw new UnauthorizedError("User not found");
  }

  if (isAccountLocked(user)) {
    throw new UnauthorizedError("Account is temporarily locked. Please try again later or reset your password.");
  }

  const isCurrentPasswordValid = await verifyPassword(currentPassword, user.password);

  if (!isCurrentPasswordValid) {
    await registerFailedLoginAttempt(user);
    throw new UnauthorizedError("Current password is incorrect");
  }

  const passwordHash = await hashPassword(newPassword);

  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        password: passwordHash,
        failedLoginAttempts: 0,
        lockUntil: null,
        suspiciousActivityCount: 0,
      },
      $inc: {
        tokenVersion: 1,
      },
      $unset: {
        refreshTokenHash: 1,
        refreshTokenExpiresAt: 1,
        refreshTokenRotatedAt: 1,
        passwordResetToken: 1,
        passwordResetExpiresAt: 1,
      },
    }
  );

  clearAuthCookies(res);

  res.status(200).json({
    success: true,
    message: "Password changed successfully. Please log in again.",
  });
});

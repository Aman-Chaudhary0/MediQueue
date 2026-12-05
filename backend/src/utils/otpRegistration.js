import OtpRegistration from "../models/otp.model.js";
import { ValidationError } from "./errors.js";
import { compareOtp } from "./otp.js";

const MAX_OTP_ATTEMPTS = 5;

const otpAttemptLimit = {
  $or: [
    { failedAttempts: { $lt: MAX_OTP_ATTEMPTS } },
    { failedAttempts: { $exists: false } },
  ],
};

export const consumeOtp = async ({ email, otp, expectedRole }) => {
  const now = new Date();
  const otpRecord = await OtpRegistration.findOne({ email });

  if (!otpRecord || otpRecord.expiresAt.getTime() <= now.getTime()) {
    if (otpRecord) await OtpRegistration.deleteOne({ _id: otpRecord._id });
    throw new ValidationError("OTP not found or expired. Please request a new OTP.");
  }

  if (expectedRole && otpRecord.role !== expectedRole) {
    throw new ValidationError("OTP is not valid for this verification flow.");
  }

  if (!compareOtp({ otp, otpHash: otpRecord.otpHash })) {
    const updatedRecord = await OtpRegistration.findOneAndUpdate(
      {
        _id: otpRecord._id,
        expiresAt: { $gt: now },
        ...otpAttemptLimit,
      },
      { $inc: { failedAttempts: 1 } },
      { returnDocument: "after" }
    );

    if (!updatedRecord || updatedRecord.failedAttempts >= MAX_OTP_ATTEMPTS) {
      await OtpRegistration.deleteOne({ _id: otpRecord._id });
    }

    throw new ValidationError("Invalid OTP. Please request a new one if it has expired.");
  }

  const consumedRecord = await OtpRegistration.findOneAndDelete({
    _id: otpRecord._id,
    otpHash: otpRecord.otpHash,
    expiresAt: { $gt: now },
    ...otpAttemptLimit,
    ...(expectedRole ? { role: expectedRole } : {}),
  });

  if (!consumedRecord) {
    throw new ValidationError("OTP is no longer valid. Please request a new one.");
  }

  return consumedRecord;
};

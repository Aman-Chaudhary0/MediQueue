import assert from "node:assert/strict";
import test from "node:test";
import { validateEnvironment } from "../src/config/environment.js";
import {
  compareOtp,
  generateNumericOtp,
  hashOtp,
  shouldExposeDevelopmentOtp,
} from "../src/utils/otp.js";
import { isSupportedImageFile } from "../src/utils/uploadImage.js";

const productionEnvironment = {
  NODE_ENV: "production",
  MONGO_URI: "mongodb://localhost:27017/mediqueue",
  JWT_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32),
  OTP_HASH_SECRET: "c".repeat(32),
  FRONTEND_URL: "https://mediqueue.example",
  BREVO_API_KEY: "test-api-key",
  BREVO_SENDER_EMAIL: "notifications@mediqueue.example",
};

test("production environment requires distinct strong secrets and a secure origin", () => {
  assert.equal(validateEnvironment(productionEnvironment), true);
  assert.throws(() =>
    validateEnvironment({ ...productionEnvironment, OTP_HASH_SECRET: undefined })
  );
  assert.throws(() =>
    validateEnvironment({
      ...productionEnvironment,
      JWT_REFRESH_SECRET: productionEnvironment.JWT_SECRET,
    })
  );
  assert.throws(() =>
    validateEnvironment({
      ...productionEnvironment,
      FRONTEND_URL: "http://mediqueue.example",
    })
  );
});

test("OTP generation uses the requested numeric length and keyed hashes", () => {
  const previousOtpHashSecret = process.env.OTP_HASH_SECRET;
  process.env.OTP_HASH_SECRET = "test-only-otp-hash-secret";
  try {
    const otp = generateNumericOtp({ digits: 6 });
    assert.match(otp, /^\d{6}$/);
    assert.equal(compareOtp({ otp, otpHash: hashOtp(otp) }), true);
    const wrongOtp = otp === "000000" ? "000001" : "000000";
    assert.equal(compareOtp({ otp: wrongOtp, otpHash: hashOtp(otp) }), false);
    assert.throws(() => generateNumericOtp({ digits: 3 }));
  } finally {
    if (previousOtpHashSecret === undefined) {
      delete process.env.OTP_HASH_SECRET;
    } else {
      process.env.OTP_HASH_SECRET = previousOtpHashSecret;
    }
  }
});

test("development OTP exposure requires explicit development mode and opt-in", () => {
  assert.equal(shouldExposeDevelopmentOtp({ NODE_ENV: "production", EXPOSE_DEVELOPMENT_OTP: "true" }), false);
  assert.equal(shouldExposeDevelopmentOtp({ NODE_ENV: "development" }), false);
  assert.equal(shouldExposeDevelopmentOtp({ NODE_ENV: "development", EXPOSE_DEVELOPMENT_OTP: "true" }), true);
});

test("image validation checks both the declared MIME type and file signature", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(isSupportedImageFile({ mimetype: "image/png", buffer: png }), true);
  assert.equal(isSupportedImageFile({ mimetype: "image/jpeg", buffer: png }), false);
  assert.equal(isSupportedImageFile({ mimetype: "image/svg+xml", buffer: png }), false);
});

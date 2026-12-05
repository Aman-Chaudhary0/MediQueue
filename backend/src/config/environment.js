const allowedEnvironments = new Set(["development", "production", "test"]);

const parseOrigin = (value) => {
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.origin !== value ||
      url.origin === "null"
    ) return null;
    return url;
  } catch {
    return null;
  }
};

export const validateEnvironment = (env = process.env) => {
  if (!allowedEnvironments.has(env.NODE_ENV)) {
    throw new Error("NODE_ENV must be explicitly set to development, test, or production");
  }

  for (const key of ["MONGO_URI", "JWT_SECRET"]) {
    if (!env[key]?.trim()) {
      throw new Error(`${key} is required`);
    }
  }

  if (env.NODE_ENV === "production") {
    for (const key of [
      "JWT_REFRESH_SECRET",
      "OTP_HASH_SECRET",
      "FRONTEND_URL",
      "BREVO_API_KEY",
      "BREVO_SENDER_EMAIL",
    ]) {
      if (!env[key]?.trim()) {
        throw new Error(`${key} is required in production`);
      }
    }

    for (const key of ["JWT_SECRET", "JWT_REFRESH_SECRET", "OTP_HASH_SECRET"]) {
      if (env[key].length < 32) {
        throw new Error(`${key} must contain at least 32 characters in production`);
      }
    }

    if (
      env.JWT_SECRET === env.JWT_REFRESH_SECRET ||
      env.JWT_SECRET === env.OTP_HASH_SECRET ||
      env.JWT_REFRESH_SECRET === env.OTP_HASH_SECRET
    ) {
      throw new Error("JWT and OTP secrets must be distinct in production");
    }

    const origins = env.FRONTEND_URL.split(",").map((origin) => origin.trim());
    if (
      !origins.length ||
      origins.some((origin) => {
        const url = parseOrigin(origin);
        const localHost = url && ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
        return !url || (url.protocol !== "https:" && !localHost);
      })
    ) {
      throw new Error("FRONTEND_URL must contain HTTPS origins (HTTP is allowed only for localhost)");
    }
  }

  return true;
};

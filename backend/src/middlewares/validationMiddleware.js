import { ValidationError } from "../utils/errors.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d])[A-Za-z\d\S]{8,}$/;
const PHONE_REGEX = /^\+?[0-9\s()-]{7,20}$/;
const OTP_REGEX = /^\d{4,8}$/;
const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

const toSafeString = (value) =>
  String(value)
    .replace(/\0/g, "")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/[<>]/g, "")
    .trim();

const assertNoDangerousKeys = (value, path = "input") => {
  if (!value || typeof value !== "object") {
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoDangerousKeys(item, `${path}[${index}]`));
    return;
  }

  Object.entries(value).forEach(([key, nestedValue]) => {
    if (key.startsWith("$") || key.includes(".")) {
      throw new ValidationError(`Invalid field name detected at ${path}.${key}`);
    }

    assertNoDangerousKeys(nestedValue, `${path}.${key}`);
  });
};

const sanitizeValue = (value) => {
  if (typeof value === "string") {
    return toSafeString(value);
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [key, sanitizeValue(nestedValue)])
    );
  }

  return value;
};

const sanitizeObjectInPlace = (value) => {
  if (!value || typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      value[index] = sanitizeValue(value[index]);
    }
    return value;
  }

  for (const key of Object.keys(value)) {
    value[key] = sanitizeValue(value[key]);
  }

  return value;
};

const getTrimmedString = (value) => (typeof value === "string" ? value.trim() : "");

const ensureRequiredString = (value, message) => {
  if (!getTrimmedString(value)) {
    throw new ValidationError(message);
  }
};

const ensureEmail = (value, message = "Invalid email format") => {
  if (!EMAIL_REGEX.test(getTrimmedString(value))) {
    throw new ValidationError(message);
  }
};

const ensureStrongPassword = (value) => {
  if (!PASSWORD_REGEX.test(String(value || ""))) {
    throw new ValidationError(
      "Password must be at least 8 characters and include uppercase, lowercase, number, and special character"
    );
  }
};

const ensurePhoneNumber = (value, message = "Invalid phone number") => {
  const normalized = getTrimmedString(value);
  const digitCount = normalized.replace(/\D/g, "").length;

  if (!PHONE_REGEX.test(normalized) || digitCount < 10 || digitCount > 15) {
    throw new ValidationError(message);
  }
};

const ensureObjectId = (value, message) => {
  if (!OBJECT_ID_REGEX.test(getTrimmedString(value))) {
    throw new ValidationError(message);
  }
};

const ensureFutureOrTodayDate = (value, message = "Appointment date cannot be in the past") => {
  const dateOnlyMatch = typeof value === "string"
    ? value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
    : null;
  let date;

  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    date = new Date(Number(year), Number(month) - 1, Number(day));
    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      date = null;
    }
  } else {
    date = new Date(value);
  }

  if (!date || Number.isNaN(date.getTime())) {
    throw new ValidationError("Invalid appointment date");
  }

  const candidate = new Date(date);
  candidate.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (candidate < today) {
    throw new ValidationError(message);
  }
};

const runValidation = (validator) => (req, res, next) => {
  try {
    validator(req);
    next();
  } catch (error) {
    next(error);
  }
};

export const sanitizeRequest = runValidation((req) => {
  sanitizeObjectInPlace(req.query);
  sanitizeObjectInPlace(req.params);
  sanitizeObjectInPlace(req.body);

  assertNoDangerousKeys(req.query, "query");
  assertNoDangerousKeys(req.params, "params");
  assertNoDangerousKeys(req.body, "body");
});

export const validateRegisterInput = runValidation((req) => {
  ensureRequiredString(req.body.name, "Name is required");
  ensureRequiredString(req.body.email, "Email is required");
  ensureEmail(req.body.email);
  ensureRequiredString(req.body.password, "Password is required");
  ensureStrongPassword(req.body.password);
});

export const validateLoginInput = runValidation((req) => {
  ensureRequiredString(req.body.email, "Email is required");
  ensureEmail(req.body.email);
  ensureRequiredString(req.body.password, "Password is required");
});

export const validateVerifyOtpInput = runValidation((req) => {
  ensureRequiredString(req.body.email, "Email is required");
  ensureEmail(req.body.email);

  if (!OTP_REGEX.test(getTrimmedString(req.body.otp))) {
    throw new ValidationError("OTP must contain 4 to 8 digits");
  }
});

export const validateForgotPasswordInput = runValidation((req) => {
  ensureRequiredString(req.body.email, "Email is required");
  ensureEmail(req.body.email);
});

export const validateResetPasswordInput = runValidation((req) => {
  ensureRequiredString(req.body.token, "Reset token is required");
  ensureRequiredString(req.body.password, "Password is required");
  ensureStrongPassword(req.body.password);
});

export const validateChangePasswordInput = runValidation((req) => {
  ensureRequiredString(req.body.currentPassword, "Current password is required");
  ensureRequiredString(req.body.newPassword, "New password is required");
  ensureStrongPassword(req.body.newPassword);

  if (String(req.body.currentPassword) === String(req.body.newPassword)) {
    throw new ValidationError("New password must be different from the current password");
  }
});

export const validateDoctorRegistrationInput = runValidation((req) => {
  ensureRequiredString(req.body.name, "Name is required");
  if (req.body.name.trim().length > 100) {
    throw new ValidationError("Name cannot exceed 100 characters");
  }
  ensureRequiredString(req.body.email, "Email is required");
  ensureEmail(req.body.email);
  ensureRequiredString(req.body.password, "Password is required");
  ensureStrongPassword(req.body.password);
});

export const validateDoctorOtpVerificationInput = runValidation((req) => {
  ensureRequiredString(req.body.email, "Email is required");
  ensureEmail(req.body.email);

  if (!OTP_REGEX.test(getTrimmedString(req.body.otp))) {
    throw new ValidationError("OTP must contain 4 to 8 digits");
  }
});

export const validateAdminListQuery = runValidation((req) => {
  const allowedFields = new Set(["page", "limit", "search"]);
  for (const field of Object.keys(req.query)) {
    if (!allowedFields.has(field)) {
      throw new ValidationError(`Unsupported list query field: ${field}`);
    }
  }

  for (const field of ["page", "limit"]) {
    const value = req.query[field];
    if (typeof value !== "undefined" && !/^[1-9]\d*$/.test(String(value))) {
      throw new ValidationError(`${field} must be a positive integer`);
    }
  }

  if (typeof req.query.page !== "undefined" && Number(req.query.page) > 10000) {
    throw new ValidationError("page cannot exceed 10000");
  }

  if (typeof req.query.limit !== "undefined" && Number(req.query.limit) > 100) {
    throw new ValidationError("limit cannot exceed 100");
  }

  if (
    typeof req.query.search !== "undefined" &&
    (typeof req.query.search !== "string" || req.query.search.length > 100)
  ) {
    throw new ValidationError("search must be text no longer than 100 characters");
  }
});

export const validateDoctorApprovalAction = runValidation((req) => {
  ensureObjectId(req.params.doctorId, "Invalid doctorId");
  const allowedFields = new Set(["action"]);
  for (const field of Object.keys(req.body || {})) {
    if (!allowedFields.has(field)) {
      throw new ValidationError(`Unsupported doctor approval field: ${field}`);
    }
  }
  if (!["approve", "reject", "suspend", "deactivate", "reactivate"].includes(req.body?.action)) {
    throw new ValidationError("Invalid doctor action");
  }
});

export const validateAdminUserId = runValidation((req) => {
  ensureObjectId(req.params.userId, "Invalid userId");
});

export const validateDoctorIdParam = runValidation((req) => {
  ensureObjectId(req.params.doctorId, "Invalid doctorId");
});

export const validateDoctorStatusInput = runValidation((req) => {
  ensureObjectId(req.params.doctorId, "Invalid doctorId");
  const allowedFields = new Set(["status"]);
  for (const field of Object.keys(req.body || {})) {
    if (!allowedFields.has(field)) {
      throw new ValidationError(`Unsupported doctor status field: ${field}`);
    }
  }
  if (!["active", "inactive", "on-leave"].includes(req.body?.status)) {
    throw new ValidationError("Invalid doctor status");
  }
});

export const validateContactInput = runValidation((req) => {
  ensureRequiredString(req.body.name, "Name is required");
  ensureRequiredString(req.body.email, "Email is required");
  ensureEmail(req.body.email);
  ensureRequiredString(req.body.phone, "Phone number is required");
  ensurePhoneNumber(req.body.phone);
  ensureRequiredString(req.body.message, "Message is required");
});

export const validateAvailableSlotsQuery = runValidation((req) => {
  ensureRequiredString(req.query.doctorId, "doctorId is required");
  ensureObjectId(req.query.doctorId, "Invalid doctorId");
  ensureRequiredString(req.query.date, "date is required");
  ensureFutureOrTodayDate(req.query.date);
});

export const validateAppointmentBookingInput = runValidation((req) => {
  ensureRequiredString(req.body.doctorId, "doctorId is required");
  ensureObjectId(req.body.doctorId, "Invalid doctorId");
  ensureRequiredString(req.body.appointmentDate, "appointmentDate is required");
  ensureFutureOrTodayDate(req.body.appointmentDate);
  ensureRequiredString(req.body.startTime, "startTime is required");
  ensureRequiredString(req.body.endTime, "endTime is required");

  const timePattern = /^(?:0?[1-9]|1[0-2]):[0-5]\d\s(?:AM|PM)$/i;
  if (!timePattern.test(req.body.startTime) || !timePattern.test(req.body.endTime)) {
    throw new ValidationError("Appointment times must use a valid 12-hour time format");
  }

  if (req.body.reason !== undefined && (typeof req.body.reason !== "string" || req.body.reason.length > 500)) {
    throw new ValidationError("Reason must be a text field not exceeding 500 characters");
  }
  if (req.body.notes !== undefined && (typeof req.body.notes !== "string" || req.body.notes.length > 1000)) {
    throw new ValidationError("Notes must be a text field not exceeding 1000 characters");
  }
});

export const validateDoctorProfileInput = runValidation((req) => {
  if (typeof req.body.userId !== "undefined") {
    ensureObjectId(req.body.userId, "Invalid userId");
  }

  if (typeof req.body.mobileNo !== "undefined") {
    ensurePhoneNumber(req.body.mobileNo);
  }

  if (typeof req.body.consultationFee !== "undefined" && Number(req.body.consultationFee) < 0) {
    throw new ValidationError("Consultation fee must be a positive number");
  }

  if (typeof req.body.experience !== "undefined" && Number(req.body.experience) < 0) {
    throw new ValidationError("Experience must be a positive number");
  }
});

export const validatePatientProfileInput = runValidation((req) => {
  if (typeof req.body.fullname !== "undefined") {
    if (
      typeof req.body.fullname !== "string" ||
      req.body.fullname.trim().length < 2 ||
      req.body.fullname.trim().length > 100
    ) {
      throw new ValidationError("Name must be between 2 and 100 characters");
    }
  }

  // Validate phone number (both mobileNo and mobileno variations)
  if (typeof req.body.mobileNo !== "undefined") {
    ensurePhoneNumber(req.body.mobileNo);
  }

  if (typeof req.body.mobileno !== "undefined") {
    ensurePhoneNumber(req.body.mobileno);
  }

  // Validate age
  if (typeof req.body.age !== "undefined" && req.body.age !== "") {
    const age = Number(req.body.age);
    if (!Number.isFinite(age) || age < 0 || age > 150) {
      throw new ValidationError("Age must be a valid number between 0 and 150");
    }
  }

  if (typeof req.body.gender !== "undefined" && !["male", "female", "other"].includes(req.body.gender)) {
    throw new ValidationError("Gender must be male, female, or other");
  }

  // Validate medical history (optional string)
  if (typeof req.body.medicalHistory !== "undefined" && req.body.medicalHistory !== null) {
    if (typeof req.body.medicalHistory !== "string") {
      throw new ValidationError("Medical history must be a text field");
    }
    if (req.body.medicalHistory.length > 2000) {
      throw new ValidationError("Medical history cannot exceed 2000 characters");
    }
  }

  // Validate allergies (optional string)
  if (typeof req.body.allergies !== "undefined" && req.body.allergies !== null) {
    if (typeof req.body.allergies !== "string") {
      throw new ValidationError("Allergies must be a text field");
    }
    if (req.body.allergies.length > 500) {
      throw new ValidationError("Allergies cannot exceed 500 characters");
    }
  }

  // Validate current medications (optional string)
  if (typeof req.body.currentMedications !== "undefined" && req.body.currentMedications !== null) {
    if (typeof req.body.currentMedications !== "string") {
      throw new ValidationError("Current medications must be a text field");
    }
    if (req.body.currentMedications.length > 500) {
      throw new ValidationError("Current medications cannot exceed 500 characters");
    }
  }

  // Validate emergency contact (optional object)
  if (typeof req.body.emergencyContact !== "undefined" && req.body.emergencyContact !== null) {
    let emergencyContactObj;
    
    // Handle string JSON from FormData
    if (typeof req.body.emergencyContact === "string") {
      try {
        emergencyContactObj = JSON.parse(req.body.emergencyContact);
      } catch (e) {
        throw new ValidationError("Emergency contact must be a valid object");
      }
    } else {
      emergencyContactObj = req.body.emergencyContact;
    }

    if (!emergencyContactObj || typeof emergencyContactObj !== "object" || Array.isArray(emergencyContactObj)) {
      throw new ValidationError("Emergency contact must be an object");
    }

    // Validate name (optional)
    if (emergencyContactObj.name !== undefined && emergencyContactObj.name !== "") {
      if (typeof emergencyContactObj.name !== "string" || emergencyContactObj.name.length > 100) {
        throw new ValidationError("Emergency contact name must be a text field not exceeding 100 characters");
      }
    }

    // Validate relationship (optional)
    if (emergencyContactObj.relationship !== undefined && emergencyContactObj.relationship !== "") {
      if (typeof emergencyContactObj.relationship !== "string" || emergencyContactObj.relationship.length > 50) {
        throw new ValidationError("Relationship must be a text field not exceeding 50 characters");
      }
    }

    // Validate phone (optional, but if present must be valid)
    if (emergencyContactObj.phone !== undefined && emergencyContactObj.phone !== "") {
      ensurePhoneNumber(emergencyContactObj.phone, "Emergency contact phone number is invalid");
    }
    req.body.emergencyContact = emergencyContactObj;
  }

  // Validate insurance details (optional object)
  if (typeof req.body.insuranceDetails !== "undefined" && req.body.insuranceDetails !== null) {
    let insuranceObj;
    
    // Handle string JSON from FormData
    if (typeof req.body.insuranceDetails === "string") {
      try {
        insuranceObj = JSON.parse(req.body.insuranceDetails);
      } catch (e) {
        throw new ValidationError("Insurance details must be a valid object");
      }
    } else {
      insuranceObj = req.body.insuranceDetails;
    }

    if (!insuranceObj || typeof insuranceObj !== "object" || Array.isArray(insuranceObj)) {
      throw new ValidationError("Insurance details must be an object");
    }

    // Validate provider (optional)
    if (insuranceObj.provider !== undefined && insuranceObj.provider !== "") {
      if (typeof insuranceObj.provider !== "string" || insuranceObj.provider.length > 100) {
        throw new ValidationError("Insurance provider must not exceed 100 characters");
      }
    }

    // Validate policy number (optional)
    if (insuranceObj.policyNumber !== undefined && insuranceObj.policyNumber !== "") {
      if (typeof insuranceObj.policyNumber !== "string" || insuranceObj.policyNumber.length > 50) {
        throw new ValidationError("Policy number must not exceed 50 characters");
      }
    }

    // Validate group number (optional)
    if (insuranceObj.groupNumber !== undefined && insuranceObj.groupNumber !== "") {
      if (typeof insuranceObj.groupNumber !== "string" || insuranceObj.groupNumber.length > 50) {
        throw new ValidationError("Group number must not exceed 50 characters");
      }
    }
    req.body.insuranceDetails = insuranceObj;
  }
});

export const validateRescheduleInput = runValidation((req) => {
  ensureRequiredString(req.body.appointmentDate, "appointmentDate is required");
  ensureFutureOrTodayDate(req.body.appointmentDate);
  ensureRequiredString(req.body.startTime, "startTime is required");
  ensureRequiredString(req.body.endTime, "endTime is required");
});

export const validateReviewInput = runValidation((req) => {
  const rating = Number(req.body.rating);
  if (!req.body.rating || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ValidationError("Rating must be an integer between 1 and 5");
  }
  req.body.rating = rating;
  if (req.body.review !== undefined && typeof req.body.review !== "string") {
    throw new ValidationError("Review must be a text field");
  }
  if (req.body.review !== undefined && req.body.review.length > 1000) {
    throw new ValidationError("Review cannot exceed 1000 characters");
  }
});

export const validateConsultationInput = runValidation((req) => {
  const allowedFields = new Set([
    "consultationNotes",
    "diagnosis",
    "prescription",
    "prescribedMedications",
    "followUpRequired",
    "followUpNotes",
  ]);
  const body = req.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ValidationError("Consultation details must be an object");
  }

  for (const field of Object.keys(body)) {
    if (!allowedFields.has(field)) {
      throw new ValidationError(`Unsupported consultation field: ${field}`);
    }
  }

  const textFields = {
    consultationNotes: 2000,
    diagnosis: 1000,
    prescription: 2000,
    followUpNotes: 1000,
  };
  let hasClinicalContent = false;

  for (const [field, maxLength] of Object.entries(textFields)) {
    if (typeof body[field] === "undefined") continue;
    if (typeof body[field] !== "string") {
      throw new ValidationError(`${field} must be a text field`);
    }

    body[field] = body[field].trim();
    if (body[field].length > maxLength) {
      throw new ValidationError(`${field} cannot exceed ${maxLength} characters`);
    }
    if (["consultationNotes", "diagnosis", "prescription"].includes(field) && body[field]) {
      hasClinicalContent = true;
    }
  }

  if (typeof body.followUpRequired !== "undefined" && typeof body.followUpRequired !== "boolean") {
    throw new ValidationError("followUpRequired must be a boolean");
  }

  if (typeof body.prescribedMedications !== "undefined") {
    if (!Array.isArray(body.prescribedMedications) || body.prescribedMedications.length > 20) {
      throw new ValidationError("prescribedMedications must be a list of no more than 20 items");
    }

    const medicationFields = {
      medicationName: 200,
      dosage: 100,
      frequency: 100,
      duration: 100,
      instructions: 500,
    };

    body.prescribedMedications = body.prescribedMedications.map((medication) => {
      if (!medication || typeof medication !== "object" || Array.isArray(medication)) {
        throw new ValidationError("Each prescribed medication must be an object");
      }

      for (const field of Object.keys(medication)) {
        if (!Object.prototype.hasOwnProperty.call(medicationFields, field)) {
          throw new ValidationError(`Unsupported prescribed medication field: ${field}`);
        }
      }

      const normalized = {};
      for (const [field, maxLength] of Object.entries(medicationFields)) {
        const value = medication[field];
        if (field === "instructions" && typeof value === "undefined") continue;
        if (typeof value !== "string" || (field !== "instructions" && !value.trim())) {
          throw new ValidationError(`${field} is required for each prescribed medication`);
        }
        normalized[field] = value.trim();
        if (normalized[field].length > maxLength) {
          throw new ValidationError(`${field} cannot exceed ${maxLength} characters`);
        }
      }
      return normalized;
    });

    if (body.prescribedMedications.length > 0) {
      hasClinicalContent = true;
    }
  }

  if (!hasClinicalContent) {
    throw new ValidationError("Add consultation notes, a diagnosis, or prescription details");
  }
});

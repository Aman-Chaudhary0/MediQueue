import Appointment from "../models/appointment.model.js";
import Patient from "../models/patient.model.js";
import Doctor from "../models/docter.model.js";
import Schedule from "../models/Schedule.model.js";
import User from "../models/user.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  ForbiddenError,
} from "../utils/errors.js";
import { sendMail } from "../utils/email.js";
import { publishQueueUpdate } from "../websocket/queueSocket.js";

// keep these in sync with queue.controller.js (queue logic depends on them)
const SLOT_DURATION_IN_MINUTES = 30;
const WORKING_HOURS = {
  startMinutes: 9 * 60,
  endMinutes: 17 * 60,
};
const EXCLUDED_SLOT_START_TIMES = new Set(["11:00 AM", "2:00 PM"]);

// Refund is applicable when cancelled >= this many hours before appointment
const REFUND_CUTOFF_HOURS = 24;

const assertAppointmentAccess = async (appointment, user) => {
  if (user.role === "admin") return;

  if (user.role === "patient") {
    const patient = await Patient.findOne({ user: user._id }).select("_id");
    const appointmentPatientId = String(appointment.patient?._id || appointment.patient);
    if (!patient || String(patient._id) !== appointmentPatientId) {
      throw new ForbiddenError("You can only access your own appointments");
    }
    return;
  }

  if (user.role === "doctor") {
    const doctor = await Doctor.findOne({ user: user._id }).select("_id");
    const appointmentDoctorId = String(appointment.doctor?._id || appointment.doctor);
    if (!doctor || String(doctor._id) !== appointmentDoctorId) {
      throw new ForbiddenError("You can only access appointments assigned to you");
    }
    return;
  }

  throw new ForbiddenError("You are not allowed to access this appointment");
};

const padTime = (value) => String(value).padStart(2, "0");

const formatMinutesToTime = (totalMinutes) => {
  const hours24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${padTime(minutes)} ${period}`;
};

const getDayRange = (dateValue) => {
  const date = new Date(dateValue);
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  return { startOfDay, endOfDay };
};

const parseTimeTo24Hour = (timeValue) => {
  const match = String(timeValue || "").match(/^(\d{1,2}):(\d{2})\s(AM|PM)$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 1 || hours > 12 || minutes > 59) return null;
  const period = match[3].toUpperCase();
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return { hours, minutes };
};

const parseAppointmentDate = (value) => {
  if (typeof value !== "string" || !value.trim()) return null;
  const dateOnlyMatch = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let date;

  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    date = new Date(Number(year), Number(month) - 1, Number(day));
    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      return null;
    }
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
};

const isDoctorBookable = (doctor) =>
  doctor?.verificationStatus === "approved" &&
  doctor.status === "active" &&
  doctor.isAvailable !== false;

const isDuplicateKeyError = (error) => error?.code === 11000;

const parseTimeToMinutes = (timeValue) => {
  const parsedTime = parseTimeTo24Hour(timeValue);
  if (!parsedTime) return null;
  return parsedTime.hours * 60 + parsedTime.minutes;
};

const getAppointmentEndDateTime = (appointmentDateValue, endTime) => {
  const appointmentDate = new Date(appointmentDateValue);
  if (Number.isNaN(appointmentDate.getTime())) return null;
  const parsedTime = parseTimeTo24Hour(endTime);
  if (!parsedTime) return null;
  const endDateTime = new Date(appointmentDate);
  endDateTime.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);
  return endDateTime;
};

const getAppointmentStartDateTime = (appointmentDateValue, startTime) => {
  const appointmentDate = new Date(appointmentDateValue);
  if (Number.isNaN(appointmentDate.getTime())) return null;
  const parsedTime = parseTimeTo24Hour(startTime);
  if (!parsedTime) return null;
  const startDateTime = new Date(appointmentDate);
  startDateTime.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);
  return startDateTime;
};

const cancelExpiredAppointments = async () => {
  const activeAppointments = await Appointment.find({
    status: { $in: ["pending", "confirmed"] },
  }).select("_id appointmentDate endTime doctor patient");

  const now = new Date();
  const expiredAppointments = activeAppointments
    .filter((a) => {
      const end = getAppointmentEndDateTime(a.appointmentDate, a.endTime);
      return end && end < now;
    });

  if (expiredAppointments.length === 0) return;

  for (const appointment of expiredAppointments) {
    const result = await Appointment.updateOne(
      { _id: appointment._id, status: { $in: ["pending", "confirmed"] } },
      {
        $set: {
          status: "cancelled",
          cancelledAt: now,
          cancelledBy: "admin",
          slotReserved: false,
        },
      }
    );
    if (result.matchedCount === 1) {
      publishQueueUpdate({ doctorId: appointment.doctor, patientId: appointment.patient });
    }
  }
};

const buildDailySlots = ({
  startMinutes = WORKING_HOURS.startMinutes,
  endMinutes = WORKING_HOURS.endMinutes,
  slotDuration = SLOT_DURATION_IN_MINUTES,
  breaks = [],
  maxPatientsPerDay,
} = {}) => {
  const slots = [];
  const parsedBreaks = breaks
    .map((b) => ({
      startMinutes: parseTimeToMinutes(b?.startTime),
      endMinutes: parseTimeToMinutes(b?.endTime),
    }))
    .filter((b) => b.startMinutes !== null && b.endMinutes !== null && b.endMinutes > b.startMinutes);

  for (
    let cur = startMinutes;
    cur < endMinutes;
    cur += slotDuration
  ) {
    const end = cur + slotDuration;
    if (end > endMinutes) break;
    if (parsedBreaks.some((b) => cur < b.endMinutes && end > b.startMinutes)) continue;
    const startTime = formatMinutesToTime(cur);
    if (EXCLUDED_SLOT_START_TIMES.has(startTime)) continue;
    slots.push({
      startTime,
      endTime: formatMinutesToTime(end),
      label: `${startTime} - ${formatMinutesToTime(end)}`,
      period:
        cur < 12 * 60 ? "Morning" : cur < 17 * 60 ? "Afternoon" : "Evening",
    });
  }

  return maxPatientsPerDay ? slots.slice(0, maxPatientsPerDay) : slots;
};

const getDailySlotsForDoctorDate = async (doctor, requestedDate) => {
  if (!isDoctorBookable(doctor)) return [];

  const schedule = await Schedule.findOne({
    doctor: doctor._id,
    dayOfWeek: requestedDate.getDay(),
  });

  if (!schedule) return buildDailySlots();
  if (!schedule.isAvailable) return [];

  const startMinutes = parseTimeToMinutes(schedule.startTime);
  const endMinutes = parseTimeToMinutes(schedule.endTime);
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return [];

  return buildDailySlots({
    startMinutes,
    endMinutes,
    slotDuration: schedule.slotDuration || SLOT_DURATION_IN_MINUTES,
    breaks: schedule.breaks || [],
    maxPatientsPerDay: schedule.maxPatientsPerDay,
  });
};

const getTokenNumberForSlot = (dailySlots, startTime) => {
  const idx = dailySlots.findIndex((s) => s.startTime === startTime);
  return idx === -1 ? null : `A${idx + 1}`;
};

// ─── Email helpers ───────────────────────────────────────────────────────────

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

const deliverAppointmentEmail = async (recipient, send) => {
  if (!recipient) return "not_sent";
  if (process.env.NODE_ENV === "test") return "suppressed";
  try {
    await send();
    return "sent";
  } catch {
    console.error("Appointment email notification could not be delivered");
    return "failed";
  }
};

const sendBookingConfirmationEmail = async ({
  patientEmail,
  patientName,
  doctorName,
  appointmentDate,
  startTime,
  tokenNumber,
}) => {
  const date = formatDate(appointmentDate);
  const safePatientName = escapeHtml(patientName);
  const safeDoctorName = escapeHtml(doctorName);
  const safeTime = escapeHtml(startTime);
  const safeToken = escapeHtml(tokenNumber);
  await sendMail({
    to: patientEmail,
    subject: "Appointment Confirmed – MediQueue",
    text: `Hi ${patientName}, your appointment with Dr. ${doctorName} is booked for ${date} at ${startTime}. Your token number is ${tokenNumber}.`,
    html: `<p>Hi <strong>${safePatientName}</strong>,</p><p>Your appointment with <strong>Dr. ${safeDoctorName}</strong> is booked for <strong>${date}</strong> at <strong>${safeTime}</strong>.</p><p>Your token number: <strong>${safeToken}</strong></p>`,
  });
};

const sendCancellationEmail = async ({ patientEmail, patientName, doctorName, appointmentDate, startTime, refundStatus }) => {
  const refundMsg =
    refundStatus === "pending"
      ? "A refund has been initiated and will be processed within 5–7 business days."
      : "No refund is applicable as the cancellation was made less than 24 hours before the appointment.";

  const date = formatDate(appointmentDate);
  await sendMail({
    to: patientEmail,
    subject: "Appointment Cancelled – MediQueue",
    text: `Hi ${patientName}, your appointment with Dr. ${doctorName} on ${date} at ${startTime} has been cancelled. ${refundMsg}`,
    html: `<p>Hi <strong>${escapeHtml(patientName)}</strong>,</p><p>Your appointment with <strong>Dr. ${escapeHtml(doctorName)}</strong> on <strong>${date}</strong> at <strong>${escapeHtml(startTime)}</strong> has been <strong>cancelled</strong>.</p><p>${refundMsg}</p>`,
  });
};

const sendRescheduleEmail = async ({ patientEmail, patientName, doctorName, newDate, newStartTime }) => {
  const date = formatDate(newDate);
  await sendMail({
    to: patientEmail,
    subject: "Appointment Rescheduled – MediQueue",
    text: `Hi ${patientName}, your appointment with Dr. ${doctorName} has been rescheduled to ${date} at ${newStartTime}.`,
    html: `<p>Hi <strong>${escapeHtml(patientName)}</strong>,</p><p>Your appointment with <strong>Dr. ${escapeHtml(doctorName)}</strong> has been rescheduled to <strong>${date}</strong> at <strong>${escapeHtml(newStartTime)}</strong>.</p>`,
  });
};

const sendReminderEmail = async ({ patientEmail, patientName, doctorName, appointmentDate, startTime, tokenNumber }) => {
  const date = formatDate(appointmentDate);
  await sendMail({
    to: patientEmail,
    subject: "Appointment Reminder – MediQueue",
    text: `Hi ${patientName}, reminder: you have an appointment with Dr. ${doctorName} on ${date} at ${startTime}. Your token number is ${tokenNumber}.`,
    html: `<p>Hi <strong>${escapeHtml(patientName)}</strong>,</p><p>This is a reminder that you have an appointment with <strong>Dr. ${escapeHtml(doctorName)}</strong> on <strong>${date}</strong> at <strong>${escapeHtml(startTime)}</strong>.</p><p>Your token number: <strong>${escapeHtml(tokenNumber)}</strong></p>`,
  });
};

// ─── Controllers ─────────────────────────────────────────────────────────────

export const getAvailableSlots = asyncHandler(async (req, res) => {
  await cancelExpiredAppointments();

  const { doctorId, date } = req.query;
  if (!doctorId || !date) throw new ValidationError("doctorId and date are required");

  const doctor = await Doctor.findById(doctorId).populate("user", "name email");
  if (!doctor) throw new NotFoundError("Doctor not found");

  const requestedDate = parseAppointmentDate(date);
  if (!requestedDate) throw new ValidationError("Invalid date");
  if (requestedDate < getDayRange(new Date()).startOfDay) {
    throw new ValidationError("Appointment date cannot be in the past");
  }
  if (!isDoctorBookable(doctor)) {
    throw new ConflictError("Doctor is not approved and available for bookings");
  }

  const { startOfDay, endOfDay } = getDayRange(requestedDate);
  const dailySlots = await getDailySlotsForDoctorDate(doctor, requestedDate);

  const existingAppointments = await Appointment.find({
    doctor: doctorId,
    appointmentDate: { $gte: startOfDay, $lte: endOfDay },
    status: { $ne: "cancelled" },
  }).select("startTime endTime");

  const bookedKeys = new Set(existingAppointments.map((a) => `${a.startTime}-${a.endTime}`));
  const now = new Date();

  const availableSlots = dailySlots.filter((slot) => {
    if (bookedKeys.has(`${slot.startTime}-${slot.endTime}`)) return false;
    const start = getAppointmentStartDateTime(requestedDate, slot.startTime);
    return start && start > now;
  });

  res.status(200).json({ success: true, doctor, selectedDate: startOfDay, availableSlots });
});


export const bookAppointment = asyncHandler(async (req, res) => {
  const { doctorId, appointmentDate, startTime, endTime, reason = "", notes = "" } = req.body;

  if (!doctorId || !appointmentDate || !startTime || !endTime) {
    throw new ValidationError("Please provide all required fields");
  }

  const patient = await Patient.findOne({ user: req.user._id });
  if (!patient) throw new NotFoundError("Patient profile not found");

  const doctor = await Doctor.findById(doctorId);
  if (!doctor) throw new NotFoundError("Doctor not found");
  if (!isDoctorBookable(doctor)) {
    throw new ConflictError("Doctor is not approved and available for bookings");
  }

  const normalizedDate = parseAppointmentDate(appointmentDate);
  if (!normalizedDate) throw new ValidationError("Invalid appointment date");
  const { startOfDay, endOfDay } = getDayRange(normalizedDate);
  const appointmentStartDateTime = getAppointmentStartDateTime(normalizedDate, startTime);

  if (!appointmentStartDateTime) throw new ValidationError("Invalid appointment start time");
  if (appointmentStartDateTime <= new Date()) throw new ValidationError("You cannot book an appointment in the past");

  const existing = await Appointment.findOne({
    doctor: doctorId,
    appointmentDate: { $gte: startOfDay, $lte: endOfDay },
    startTime,
    endTime,
    status: { $ne: "cancelled" },
  });
  if (existing) throw new ConflictError("Time slot already booked for this doctor");

  const dailySlots = await getDailySlotsForDoctorDate(doctor, normalizedDate);
  const selectedSlot = dailySlots.find((s) => s.startTime === startTime && s.endTime === endTime);
  if (!selectedSlot) throw new ConflictError("Doctor is not available for the selected slot");

  const tokenNumber = getTokenNumberForSlot(dailySlots, startTime);
  if (!tokenNumber) throw new ValidationError("Invalid slot selected");
  const existingToken = await Appointment.findOne({
    doctor: doctor._id,
    appointmentDate: { $gte: startOfDay, $lte: endOfDay },
    tokenNumber,
    status: { $ne: "cancelled" },
  }).select("_id");
  if (existingToken) {
    throw new ConflictError("Queue token is already assigned for this date. Please choose another slot.");
  }

  let appointment;
  try {
    appointment = await Appointment.create({
      patient: patient._id,
      doctor: doctorId,
      appointmentDate: normalizedDate,
      startTime,
      endTime,
      reason,
      notes,
      tokenNumber,
      status: "pending",
      slotReserved: true,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ConflictError("Time slot or queue token was just booked. Please choose another slot.");
    }
    throw error;
  }

  await appointment.populate([
    { path: "patient", populate: { path: "user", select: "name email" } },
    { path: "doctor", populate: { path: "user", select: "name email" } },
  ]);

  const notificationStatus = await deliverAppointmentEmail(appointment.patient?.user?.email, () =>
    sendBookingConfirmationEmail({
      patientEmail: appointment.patient.user.email,
      patientName: appointment.patient.user.name,
      doctorName: appointment.doctor?.user?.name,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      tokenNumber: appointment.tokenNumber,
    })
  );

  publishQueueUpdate({ doctorId: doctorId, patientId: patient._id });
  res.status(201).json({
    success: true,
    message: "Appointment booked successfully",
    notificationStatus,
    appointment,
  });
});


export const getPatientAppointments = asyncHandler(async (req, res) => {
  await cancelExpiredAppointments();

  const patient = await Patient.findOne({ user: req.user._id });
  if (!patient) throw new NotFoundError("Patient profile not found");

  const appointments = await Appointment.find({ patient: patient._id })
    .populate({ path: "doctor", populate: { path: "user", select: "name email" } })
    .sort({ appointmentDate: -1, createdAt: -1 });

  res.status(200).json({ success: true, appointments });
});


export const getDoctorAppointmentStats = asyncHandler(async (req, res) => {
  await cancelExpiredAppointments();

  const doctor = await Doctor.findOne({ user: req.user._id });
  if (!doctor) throw new NotFoundError("Doctor profile not found");

  const appointments = await Appointment.find({ doctor: doctor._id }).select("status appointmentDate endTime");

  const now = new Date();
  const { startOfDay, endOfDay } = getDayRange(now);

  const stats = appointments.reduce(
    (summary, a) => {
      if (a.status === "cancelled") return summary;
      summary.total += 1;
      const end = getAppointmentEndDateTime(a.appointmentDate, a.endTime);
      const isToday = a.appointmentDate >= startOfDay && a.appointmentDate <= endOfDay;
      const isUpcoming = isToday && a.status !== "completed" && end && end >= now;
      if (a.status === "completed") summary.completed += 1;
      else if (a.status === "pending" || a.status === "confirmed") summary.pending += 1;
      if (isUpcoming) summary.inProgress += 1;
      return summary;
    },
    { total: 0, completed: 0, inProgress: 0, pending: 0 }
  );

  res.status(200).json({ success: true, stats });
});


export const getDoctorUpcomingPatients = asyncHandler(async (req, res) => {
  await cancelExpiredAppointments();

  const doctor = await Doctor.findOne({ user: req.user._id });
  if (!doctor) throw new NotFoundError("Doctor profile not found");

  const { startOfDay, endOfDay } = getDayRange(new Date());

  const appointments = await Appointment.find({
    doctor: doctor._id,
    appointmentDate: { $gte: startOfDay, $lte: endOfDay },
    status: { $in: ["pending", "confirmed"] },
  })
    .populate({ path: "patient", populate: { path: "user", select: "name" } })
    .select("appointmentDate startTime tokenNumber status patient");

  const sorted = appointments.sort((a, b) => {
    const an = Number(String(a.tokenNumber || "").replace(/\D/g, "")) || 0;
    const bn = Number(String(b.tokenNumber || "").replace(/\D/g, "")) || 0;
    return an !== bn ? an - bn : String(a.startTime || "").localeCompare(String(b.startTime || ""));
  });

  res.status(200).json({ success: true, appointments: sorted });
});


export const getDoctorTodaySchedule = asyncHandler(async (req, res) => {
  await cancelExpiredAppointments();

  const doctor = await Doctor.findOne({ user: req.user._id });
  if (!doctor) throw new NotFoundError("Doctor profile not found");

  const { startOfDay, endOfDay } = getDayRange(new Date());

  const appointments = await Appointment.find({
    doctor: doctor._id,
    appointmentDate: { $gte: startOfDay, $lte: endOfDay },
    status: { $ne: "cancelled" },
  })
    .populate({ path: "patient", populate: { path: "user", select: "name" } })
    .populate({ path: "doctor", populate: { path: "user", select: "name" } })
    .select("appointmentDate startTime endTime tokenNumber status patient doctor consultationNotes diagnosis prescription prescribedMedications followUpRequired followUpNotes")
    .sort({ appointmentDate: 1, startTime: 1 });

  res.status(200).json({ success: true, appointments });
});


export const getAppointmentDetails = asyncHandler(async (req, res) => {
  await cancelExpiredAppointments();

  const appointment = await Appointment.findById(req.params.appointmentId).populate([
    { path: "patient", populate: { path: "user", select: "name email" } },
    { path: "doctor", populate: { path: "user", select: "name email" } },
  ]);

  if (!appointment) throw new NotFoundError("Appointment not found");

  await assertAppointmentAccess(appointment, req.user);

  res.status(200).json({ success: true, appointment });
});


// CANCEL APPOINTMENT — with refund logic
export const cancelAppointment = asyncHandler(async (req, res) => {
  const { reason } = req.body;

  const appointment = await Appointment.findById(req.params.appointmentId).populate([
    { path: "patient", populate: { path: "user", select: "name email" } },
    { path: "doctor", populate: { path: "user", select: "name email" } },
  ]);

  if (!appointment) throw new NotFoundError("Appointment not found");
  await assertAppointmentAccess(appointment, req.user);

  if (req.user.role === "patient" && appointment.status === "confirmed") {
    throw new ConflictError("An appointment cannot be cancelled after consultation has started");
  }
  if (appointment.status === "cancelled") {
    throw new ConflictError("Appointment is already cancelled");
  }
  if (!["pending", "confirmed"].includes(appointment.status)) {
    throw new ValidationError(`Appointment is already ${appointment.status}`);
  }

  const now = new Date();
  const appointmentStart = getAppointmentStartDateTime(appointment.appointmentDate, appointment.startTime);
  const hoursUntilAppointment = appointmentStart
    ? (appointmentStart.getTime() - now.getTime()) / (1000 * 60 * 60)
    : 0;

  // Refund applicable if cancelled >= 24 hours before
  const refundStatus = hoursUntilAppointment >= REFUND_CUTOFF_HOURS ? "pending" : "not_applicable";

  let cancelledBy = "patient";
  if (req.user.role === "doctor") cancelledBy = "doctor";
  if (req.user.role === "admin") cancelledBy = "admin";

  const cancellation = {
    status: "cancelled",
    cancelledAt: now,
    cancellationReason: reason || "",
    cancelledBy,
    refundStatus,
    slotReserved: false,
  };
  const result = await Appointment.updateOne(
    { _id: appointment._id, status: appointment.status },
    { $set: cancellation }
  );
  if (result.matchedCount !== 1) {
    throw new ConflictError("Appointment status changed before cancellation completed");
  }
  Object.assign(appointment, cancellation);

  const patientEmail = appointment.patient?.user?.email;
  const notificationStatus = await deliverAppointmentEmail(patientEmail, () =>
    sendCancellationEmail({
      patientEmail,
      patientName: appointment.patient?.user?.name,
      doctorName: appointment.doctor?.user?.name,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      refundStatus,
    })
  );

  publishQueueUpdate({ doctorId: appointment.doctor._id, patientId: appointment.patient._id });
  res.status(200).json({
    success: true,
    message: "Appointment cancelled successfully",
    notificationStatus,
    refundStatus,
    refundMessage:
      refundStatus === "pending"
        ? "Refund initiated. Will be processed in 5–7 business days."
        : "No refund applicable (cancelled less than 24 hours before appointment).",
    appointment,
  });
});


// RESCHEDULE APPOINTMENT
export const rescheduleAppointment = asyncHandler(async (req, res) => {
  const { appointmentDate, startTime, endTime } = req.body;

  if (!appointmentDate || !startTime || !endTime) {
    throw new ValidationError("appointmentDate, startTime, and endTime are required");
  }

  const original = await Appointment.findById(req.params.appointmentId).populate([
    { path: "patient", populate: { path: "user", select: "name email" } },
    { path: "doctor", populate: { path: "user", select: "name email" } },
  ]);

  if (!original) throw new NotFoundError("Appointment not found");
  if (req.user.role === "patient" && original.status === "confirmed") {
    throw new ConflictError("An appointment cannot be rescheduled after consultation has started");
  }
  if (!["pending", "confirmed"].includes(original.status)) {
    throw new ValidationError(`Cannot reschedule a ${original.status} appointment`);
  }

  // Only patient who owns it (or admin) can reschedule
  if (req.user.role === "patient") {
    const patient = await Patient.findOne({ user: req.user._id }).select("_id");
    if (!patient || String(patient._id) !== String(original.patient._id)) {
      throw new ForbiddenError("You can only reschedule your own appointments");
    }
  }

  const normalizedDate = parseAppointmentDate(appointmentDate);
  if (!normalizedDate) throw new ValidationError("Invalid appointment date");
  const newStart = getAppointmentStartDateTime(normalizedDate, startTime);
  if (!newStart) throw new ValidationError("Invalid appointment start time");
  if (newStart <= new Date()) throw new ValidationError("New appointment time must be in the future");

  const doctor = await Doctor.findById(original.doctor._id ?? original.doctor);
  if (!doctor) throw new NotFoundError("Doctor not found");
  if (!isDoctorBookable(doctor)) {
    throw new ConflictError("Doctor is not approved and available for bookings");
  }

  const { startOfDay, endOfDay } = getDayRange(normalizedDate);

  if (
    original.appointmentDate.getTime() === normalizedDate.getTime() &&
    original.startTime === startTime &&
    original.endTime === endTime
  ) {
    return res.status(200).json({
      success: true,
      message: "Appointment is already booked for the selected slot",
      appointment: original,
    });
  }

  const conflict = await Appointment.findOne({
    doctor: doctor._id,
    appointmentDate: { $gte: startOfDay, $lte: endOfDay },
    startTime,
    endTime,
    status: { $ne: "cancelled" },
    _id: { $ne: original._id },
  });
  if (conflict) throw new ConflictError("Selected time slot is already booked");

  const dailySlots = await getDailySlotsForDoctorDate(doctor, normalizedDate);
  const selectedSlot = dailySlots.find((s) => s.startTime === startTime && s.endTime === endTime);
  if (!selectedSlot) throw new ConflictError("Doctor is not available for the selected slot");

  const tokenNumber = getTokenNumberForSlot(dailySlots, startTime);
  if (!tokenNumber) throw new ValidationError("Invalid slot selected");
  const existingToken = await Appointment.findOne({
    doctor: doctor._id,
    appointmentDate: { $gte: startOfDay, $lte: endOfDay },
    tokenNumber,
    status: { $ne: "cancelled" },
    _id: { $ne: original._id },
  }).select("_id");
  if (existingToken) {
    throw new ConflictError("Queue token is already assigned for this date. Please choose another slot.");
  }

  const rescheduledAt = new Date();
  let newAppointment;
  try {
    newAppointment = await Appointment.create({
      patient: original.patient._id,
      doctor: doctor._id,
      appointmentDate: normalizedDate,
      startTime,
      endTime,
      tokenNumber,
      status: "pending",
      slotReserved: true,
      rescheduledFrom: original._id,
      rescheduledAt,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ConflictError("Selected time slot or queue token was just booked");
    }
    throw error;
  }

  const cancellation = {
    status: "cancelled",
    cancelledAt: rescheduledAt,
    cancellationReason: "Rescheduled by patient",
    cancelledBy: req.user.role,
    refundStatus: "not_applicable",
    slotReserved: false,
    rescheduledTo: newAppointment._id,
  };
  let cancellationResult;
  try {
    cancellationResult = await Appointment.updateOne(
      { _id: original._id, status: original.status },
      { $set: cancellation }
    );
  } catch (error) {
    const updatedOriginal = await Appointment.findById(original._id).select("rescheduledTo");
    if (String(updatedOriginal?.rescheduledTo) !== String(newAppointment._id)) {
      await Appointment.deleteOne({ _id: newAppointment._id, slotReserved: true });
      throw error;
    }
    cancellationResult = { matchedCount: 1 };
  }
  if (cancellationResult.matchedCount !== 1) {
    await Appointment.deleteOne({ _id: newAppointment._id, slotReserved: true });
    throw new ConflictError("Appointment status changed before rescheduling completed");
  }

  await newAppointment.populate([
    { path: "patient", populate: { path: "user", select: "name email" } },
    { path: "doctor", populate: { path: "user", select: "name email" } },
  ]);

  const patientEmail = newAppointment.patient?.user?.email;
  const notificationStatus = await deliverAppointmentEmail(patientEmail, () =>
    sendRescheduleEmail({
      patientEmail,
      patientName: newAppointment.patient?.user?.name,
      doctorName: newAppointment.doctor?.user?.name,
      newDate: newAppointment.appointmentDate,
      newStartTime: startTime,
    })
  );

  publishQueueUpdate({
    doctorId: newAppointment.doctor._id,
    patientId: newAppointment.patient._id,
  });
  res.status(201).json({
    success: true,
    message: "Appointment rescheduled successfully",
    notificationStatus,
    appointment: newAppointment,
  });
});


// MARK NO-SHOW (doctor or admin)
export const markNoShow = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.appointmentId);
  if (!appointment) throw new NotFoundError("Appointment not found");
  await assertAppointmentAccess(appointment, req.user);

  if (appointment.status !== "pending") {
    throw new ValidationError("Only pending appointments can be marked as no-show");
  }

  const now = new Date();
  const appointmentStart = getAppointmentStartDateTime(appointment.appointmentDate, appointment.startTime);
  if (appointmentStart && appointmentStart > now) {
    throw new ValidationError("Cannot mark no-show before the appointment time");
  }

  const result = await Appointment.updateOne(
    { _id: appointment._id, status: appointment.status },
    { $set: { status: "no-show", noShow: true, noShowMarkedAt: now } }
  );
  if (result.matchedCount !== 1) {
    throw new ConflictError("Appointment status changed before no-show could be recorded");
  }
  appointment.status = "no-show";
  appointment.noShow = true;
  appointment.noShowMarkedAt = now;

  publishQueueUpdate({ doctorId: appointment.doctor, patientId: appointment.patient });
  res.status(200).json({
    success: true,
    message: "Appointment marked as no-show",
    appointment,
  });
});


// SEND APPOINTMENT REMINDER (admin or system; sends email to patient)
export const sendAppointmentReminder = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.appointmentId).populate([
    { path: "patient", populate: { path: "user", select: "name email" } },
    { path: "doctor", populate: { path: "user", select: "name email" } },
  ]);

  if (!appointment) throw new NotFoundError("Appointment not found");
  if (["cancelled", "completed", "no-show"].includes(appointment.status)) {
    throw new ValidationError("Cannot send reminder for a cancelled, completed, or no-show appointment");
  }

  const patientEmail = appointment.patient?.user?.email;
  const patientName = appointment.patient?.user?.name;
  const doctorName = appointment.doctor?.user?.name;

  if (!patientEmail) throw new ValidationError("Patient email not found");

  const claimAt = new Date();
  const staleClaimBefore = new Date(claimAt.getTime() - 60 * 1000);
  const claim = await Appointment.findOneAndUpdate(
    {
      _id: appointment._id,
      status: { $in: ["pending", "confirmed"] },
      reminderSentAt: null,
      $or: [
        { reminderSendingAt: null },
        { reminderSendingAt: { $lt: staleClaimBefore } },
      ],
    },
    { $set: { reminderSendingAt: claimAt } },
    { returnDocument: "after" }
  );

  if (!claim) {
    const current = await Appointment.findById(appointment._id).select(
      "status reminderSentAt reminderSendingAt"
    );
    if (!current) throw new NotFoundError("Appointment not found");
    if (current.reminderSentAt) throw new ConflictError("Reminder was already sent");
    if (current.reminderSendingAt) throw new ConflictError("Reminder delivery is already in progress");
    throw new ValidationError("Cannot send reminder for this appointment status");
  }

  try {
    await sendReminderEmail({
      patientEmail,
      patientName,
      doctorName,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      tokenNumber: appointment.tokenNumber,
    });
  } catch (error) {
    await Appointment.updateOne(
      { _id: appointment._id, reminderSendingAt: claimAt },
      { $set: { reminderSendingAt: null } }
    );
    throw error;
  }

  const completedDelivery = await Appointment.updateOne(
    { _id: appointment._id, reminderSendingAt: claimAt },
    { $set: { reminderSentAt: new Date(), reminderSendingAt: null } }
  );
  if (completedDelivery.matchedCount !== 1) {
    throw new ConflictError("Reminder was sent but its delivery status could not be recorded");
  }

  res.status(200).json({ success: true, message: "Reminder sent successfully" });
});


// SUBMIT RATING & REVIEW (patient, after completion)
export const submitReview = asyncHandler(async (req, res) => {
  const { rating, review } = req.body;

  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    throw new ValidationError("Rating must be an integer between 1 and 5");
  }

  const patient = await Patient.findOne({ user: req.user._id }).select("_id");
  if (!patient) throw new NotFoundError("Patient profile not found");

  const appointment = await Appointment.findById(req.params.appointmentId);
  if (!appointment) throw new NotFoundError("Appointment not found");

  if (String(appointment.patient) !== String(patient._id)) {
    throw new ForbiddenError("You can only review your own appointments");
  }
  if (appointment.status !== "completed") {
    throw new ValidationError("You can only review completed appointments");
  }
  const updatedAppointment = await Appointment.findOneAndUpdate(
    {
      _id: appointment._id,
      patient: patient._id,
      status: "completed",
      rating: null,
    },
    {
      $set: {
        rating: numericRating,
        review: review || "",
        reviewSubmittedAt: new Date(),
      },
    },
    { returnDocument: "after", runValidators: true }
  );

  if (!updatedAppointment) {
    const current = await Appointment.findById(appointment._id).select("patient status rating");
    if (!current) throw new NotFoundError("Appointment not found");
    if (String(current.patient) !== String(patient._id)) {
      throw new ForbiddenError("You can only review your own appointments");
    }
    if (current.status !== "completed") {
      throw new ValidationError("You can only review completed appointments");
    }
    throw new ConflictError("You have already submitted a review for this appointment");
  }

  res.status(200).json({
    success: true,
    message: "Review submitted successfully",
    rating: updatedAppointment.rating,
    review: updatedAppointment.review,
  });
});


export const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  if (!["pending", "confirmed", "completed", "cancelled"].includes(status)) {
    throw new ValidationError("Invalid status");
  }

  const appointment = await Appointment.findById(req.params.appointmentId);

  if (!appointment) throw new NotFoundError("Appointment not found");
  await assertAppointmentAccess(appointment, req.user);

  const validNextStatuses = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["completed", "cancelled"],
  };
  if (!validNextStatuses[appointment.status]?.includes(status)) {
    throw new ValidationError(`Cannot change appointment from ${appointment.status} to ${status}`);
  }

  const update = { status };
  if (status === "cancelled") {
    update.cancelledAt = new Date();
    update.cancelledBy = req.user.role;
    update.slotReserved = false;
  }
  const result = await Appointment.updateOne(
    { _id: appointment._id, status: appointment.status },
    { $set: update }
  );
  if (result.matchedCount !== 1) {
    throw new ConflictError("Appointment status changed before this update completed");
  }
  Object.assign(appointment, update);

  publishQueueUpdate({ doctorId: appointment.doctor, patientId: appointment.patient });
  res.status(200).json({ success: true, message: "Appointment status updated", appointment });
});


export const addConsultationNotes = asyncHandler(async (req, res) => {
  const { appointmentId } = req.params;

  const appointment = await Appointment.findById(appointmentId)
    .populate("doctor", "user")
    .populate("patient", "user");

  if (!appointment) throw new NotFoundError("Appointment not found");
  await assertAppointmentAccess(appointment, req.user);
  if (appointment.status === "pending") {
    throw new ValidationError("Start the appointment before saving consultation details");
  }
  if (appointment.status !== "confirmed") {
    throw new ConflictError(`Cannot save consultation details for a ${appointment.status} appointment`);
  }

  const updates = { status: "completed" };
  for (const field of [
    "consultationNotes",
    "diagnosis",
    "prescription",
    "prescribedMedications",
    "followUpRequired",
    "followUpNotes",
  ]) {
    if (typeof req.body[field] !== "undefined") {
      updates[field] = req.body[field];
    }
  }

  const updatedAppointment = await Appointment.findOneAndUpdate(
    {
      _id: appointment._id,
      doctor: appointment.doctor._id,
      status: "confirmed",
    },
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  )
    .populate("doctor", "user")
    .populate("patient", "user");

  if (!updatedAppointment) {
    throw new ConflictError("Appointment changed before consultation details were saved");
  }

  publishQueueUpdate({
    doctorId: updatedAppointment.doctor?._id || updatedAppointment.doctor,
    patientId: updatedAppointment.patient?._id || updatedAppointment.patient,
  });

  res.status(200).json({
    success: true,
    message: "Consultation details saved successfully",
    appointment: updatedAppointment,
  });
});


export const getConsultationNotes = asyncHandler(async (req, res) => {
  const { appointmentId } = req.params;

  const appointment = await Appointment.findById(appointmentId)
    .populate("doctor")
    .populate("patient", "user");

  if (!appointment) throw new NotFoundError("Appointment not found");

  await assertAppointmentAccess(appointment, req.user);

  res.status(200).json({
    success: true,
    consultationNotes: {
      notes: appointment.consultationNotes,
      diagnosis: appointment.diagnosis,
      prescription: appointment.prescription,
      prescribedMedications: appointment.prescribedMedications,
      followUpRequired: appointment.followUpRequired,
      followUpNotes: appointment.followUpNotes,
    },
  });
});

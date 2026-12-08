
import User from "../models/user.model.js";
import Doctor from "../models/docter.model.js";
import Patient from "../models/patient.model.js";
import Appointment from "../models/appointment.model.js";
import Schedule from "../models/Schedule.model.js";
import OtpRegistration from "../models/otp.model.js";
import { recordAdminAudit } from "../utils/adminAudit.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../utils/errors.js";
import { hashPassword } from "../utils/password.js";
import {
  generateNumericOtp,
  hashOtp,
  isValidEmail,
  shouldExposeDevelopmentOtp,
} from "../utils/otp.js";
import { consumeOtp } from "../utils/otpRegistration.js";
import { sendMail } from "../utils/email.js";

const getDoctorVerificationUrl = (email) => {
  const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")[0]
    .trim();
  return `${frontendUrl.replace(/\/$/, "")}/doctor-email-verification?email=${encodeURIComponent(email)}`;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getListOptions = (query, defaultLimit = 10) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || defaultLimit);
  const search = typeof query.search === "string" ? query.search.trim() : "";
  return { page, limit, skip: (page - 1) * limit, search };
};

const formatLocalDateKey = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0"),
].join("-");

const getTodayRange = () => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfDay);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
  return { startOfDay, startOfTomorrow };
};

const appointmentTimeToMinutes = (field) => ({
  $let: {
    vars: {
      parts: {
        $regexFind: {
          input: { $ifNull: [field, ""] },
          regex: /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i,
        },
      },
    },
    in: {
      $cond: [
        { $ne: ["$$parts", null] },
        {
          $let: {
            vars: {
              hours: { $toInt: { $arrayElemAt: ["$$parts.captures", 0] } },
              minutes: { $toInt: { $arrayElemAt: ["$$parts.captures", 1] } },
              period: { $toUpper: { $arrayElemAt: ["$$parts.captures", 2] } },
            },
            in: {
              $cond: [
                {
                  $and: [
                    { $gte: ["$$hours", 1] },
                    { $lte: ["$$hours", 12] },
                    { $gte: ["$$minutes", 0] },
                    { $lte: ["$$minutes", 59] },
                  ],
                },
                {
                  $add: [
                    {
                      $multiply: [
                        {
                          $add: [
                            { $mod: ["$$hours", 12] },
                            { $cond: [{ $eq: ["$$period", "PM"] }, 12, 0] },
                          ],
                        },
                        60,
                      ],
                    },
                    "$$minutes",
                  ],
                },
                null,
              ],
            },
          },
        },
        null,
      ],
    },
  },
});

const buildAppointmentDurationPipeline = (match) => [
  { $match: match },
  {
    $project: {
      startMinutes: appointmentTimeToMinutes("$startTime"),
      endMinutes: appointmentTimeToMinutes("$endTime"),
    },
  },
  {
    $match: {
      startMinutes: { $ne: null },
      endMinutes: { $ne: null },
    },
  },
  {
    $project: {
      duration: { $subtract: ["$endMinutes", "$startMinutes"] },
    },
  },
  { $match: { duration: { $gte: 0 } } },
  { $group: { _id: null, average: { $avg: "$duration" } } },
];

// ADMIN: REGISTER DOCTOR
export const registerDoctor = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      throw new ValidationError("Please provide name, email, and password");
    }

    if (!isValidEmail(email)) {
      throw new ValidationError("Invalid email address");
    }

    // Normalize email to lowercase
    const normalizedEmail = email.toLowerCase().trim();

    // Check existing user
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      throw new ConflictError("User already exists");
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    const otp = generateNumericOtp({ digits: 6 });
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const invitation = await OtpRegistration.findOneAndUpdate(
      { email: normalizedEmail },
      {
        email: normalizedEmail,
        otpHash,
        name,
        passwordHash: hashedPassword,
        role: "doctor",
        failedAttempts: 0,
        expiresAt,
      },
      { upsert: true, new: true }
    );

    const verificationUrl = getDoctorVerificationUrl(normalizedEmail);

    let notificationStatus = "suppressed";
    if (process.env.NODE_ENV !== "test") {
      try {
        await sendMail({
          to: normalizedEmail,
          subject: "Verify your MediQueue doctor account",
          text: `Hello Dr. ${name},\n\nAn admin invited you to MediQueue. Your OTP is: ${otp}\n\nThis OTP expires in 10 minutes.\n\nComplete verification here: ${verificationUrl}\n\nIf you were not expecting this invitation, please ignore this email.`,
          html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
              <h2>Verify your MediQueue doctor account</h2>
              <p>Hello Dr. ${name},</p>
              <p>An administrator created your doctor account invitation. Use the OTP below to verify your email and activate your account.</p>
              <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">${otp}</p>
              <p>This OTP expires in 10 minutes.</p>
              <p>
                <a href="${verificationUrl}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:6px;">
                  Verify Doctor Account
                </a>
              </p>
            </div>
          `,
        });
        notificationStatus = "sent";
      } catch {
        console.error("Doctor verification email delivery failed");
        notificationStatus = "failed";
      }
    }

    const registrationResponse = {
      success: true,
      message: notificationStatus === "failed"
        ? "Invitation saved, but the verification email could not be delivered. Retry to send a new OTP."
        : "Verify the doctor's email to complete doctor registration.",
      notificationStatus,
      pendingDoctor: {
        name,
        email: normalizedEmail,
        role: "doctor",
      },
      verificationUrl,
    };

    if (shouldExposeDevelopmentOtp()) {
      registrationResponse.otp = otp;
    }

    await recordAdminAudit({
      actorId: req.user._id,
      action: "doctor.invitation_created",
      targetType: "doctor_invitation",
      targetId: invitation._id,
      outcome: notificationStatus === "failed" ? "partial" : "success",
    });

    res.status(200).json(registrationResponse);
});

export const verifyDoctorOtp = asyncHandler(async (req, res) => {
    const { email, otp } = req.body;

    if (!email || !otp) {
      throw new ValidationError("Email and OTP are required");
    }

    // Normalize email to lowercase
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      throw new ConflictError("User already exists");
    }

    const otpRecord = await consumeOtp({
      email: normalizedEmail,
      otp,
      expectedRole: "doctor",
    });

    const doctorUser = await User.create({
      name: otpRecord.name,
      email: normalizedEmail,
      password: otpRecord.passwordHash,
      role: "doctor",
    });

    const doctor = await Doctor.create({
      user: doctorUser._id,
      status: "inactive",
      isAvailable: false,
      verificationStatus: "pending",
    });

    await recordAdminAudit({
      actorId: req.user._id,
      action: "doctor.email_verified",
      targetType: "doctor",
      targetId: doctor._id,
    });

    res.status(201).json({
      success: true,
      message: "Doctor email verified and doctor account created successfully.",
      user: {
        _id: doctorUser._id,
        name: doctorUser.name,
        email: doctorUser.email,
        role: doctorUser.role,
      },
    });
});

export const updateDoctorApprovalStatus = asyncHandler(async (req, res) => {
    const { doctorId } = req.params;
    const { action } = req.body;

    const actionMap = {
      approve: {
        allowedFrom: ["pending"],
        requiredStatus: "inactive",
        requiredAvailability: false,
        verificationStatus: "approved",
        status: "active",
        isAvailable: true,
        message: "Doctor approved successfully",
      },
      reject: {
        allowedFrom: ["pending"],
        requiredStatus: "inactive",
        requiredAvailability: false,
        verificationStatus: "rejected",
        status: "inactive",
        isAvailable: false,
        message: "Doctor rejected successfully",
      },
      suspend: {
        allowedFrom: ["approved"],
        requiredStatus: "active",
        requiredAvailability: true,
        verificationStatus: "suspended",
        status: "inactive",
        isAvailable: false,
        message: "Doctor suspended successfully",
      },
      deactivate: {
        allowedFrom: ["approved"],
        requiredStatus: "active",
        requiredAvailability: true,
        status: "inactive",
        isAvailable: false,
        message: "Doctor deactivated successfully",
      },
      reactivate: {
        allowedFrom: ["approved", "suspended"],
        requiredStatus: "inactive",
        requiredAvailability: false,
        verificationStatus: "approved",
        status: "active",
        isAvailable: true,
        message: "Doctor reactivated successfully",
      },
    };

    if (!Object.prototype.hasOwnProperty.call(actionMap, action)) {
      await recordAdminAudit({
        actorId: req.user._id,
        action: "doctor.approval_action_rejected",
        targetType: "doctor",
        targetId: doctorId,
        outcome: "failure",
      });
      throw new ValidationError("Invalid action");
    }
    const updates = actionMap[action];

    const currentDoctor = await Doctor.findById(doctorId);
    if (!currentDoctor) throw new NotFoundError("Doctor not found");

    const currentVerificationStatus = currentDoctor.verificationStatus || "approved";
    const currentStatus = currentDoctor.status || "active";
    if (!updates.allowedFrom.includes(currentVerificationStatus) ||
      (updates.requiredStatus && currentStatus !== updates.requiredStatus) ||
      (typeof updates.requiredAvailability === "boolean" &&
        currentDoctor.isAvailable !== updates.requiredAvailability)) {
      await recordAdminAudit({
        actorId: req.user._id,
        action: `doctor.${action}`,
        targetType: "doctor",
        targetId: currentDoctor._id,
        outcome: "failure",
      });
      throw new ConflictError(`Cannot ${action} a ${currentVerificationStatus} ${currentStatus} doctor`);
    }

    const updateFields = {
      status: updates.status,
      isAvailable: updates.isAvailable,
      ...(updates.verificationStatus
        ? { verificationStatus: updates.verificationStatus }
        : {}),
    };
    const stateFilter = {
      _id: currentDoctor._id,
      status: currentStatus === "active" ? { $in: ["active", null] } : currentStatus,
      isAvailable: currentDoctor.isAvailable === true ? { $in: [true, null] } : currentDoctor.isAvailable,
      verificationStatus: currentVerificationStatus === "approved"
        ? { $in: ["approved", null] }
        : currentVerificationStatus,
    };
    const result = await Doctor.updateOne(
      stateFilter,
      { $set: updateFields },
      { runValidators: true }
    );

    if (result.matchedCount !== 1) {
      await recordAdminAudit({
        actorId: req.user._id,
        action: `doctor.${action}`,
        targetType: "doctor",
        targetId: currentDoctor._id,
        outcome: "failure",
      });
      throw new ConflictError("Doctor status changed before this action completed");
    }
    const doctor = await Doctor.findById(doctorId).populate("user", "name email role");

    await recordAdminAudit({
      actorId: req.user._id,
      action: `doctor.${action}`,
      targetType: "doctor",
      targetId: doctor._id,
    });

    res.status(200).json({
      success: true,
      message: updates.message,
      doctor,
    });
});






// GET ALL USERS (ADMIN ONLY)
export const getAllUsers = asyncHandler(async (req, res) => {
    const { page, limit, skip, search } = getListOptions(req.query, 50);
    const filter = search
      ? { $or: [
        { name: new RegExp(escapeRegex(search), "i") },
        { email: new RegExp(escapeRegex(search), "i") },
      ] }
      : {};
    const [totalUsers, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select("name email role phone hospital profilePic createdAt updatedAt")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    res.status(200).json({
      success: true,
      totalUsers,
      page,
      limit,
      pages: Math.ceil(totalUsers / limit),
      users,
    });
});





// GET DOCTORS ONLY
export const getAllDoctors = asyncHandler(async (req, res) => {
    const { page, limit, skip, search } = getListOptions(req.query);
    const searchPattern = search ? new RegExp(escapeRegex(search), "i") : null;
    const pipeline = [
      { $match: { role: "doctor" } },
      {
        $lookup: {
          from: Doctor.collection.name,
          localField: "_id",
          foreignField: "user",
          as: "doctorProfile",
        },
      },
      { $unwind: { path: "$doctorProfile", preserveNullAndEmptyArrays: true } },
    ];

    if (searchPattern) {
      pipeline.push({
        $match: {
          $or: [
            { name: searchPattern },
            { email: searchPattern },
            { "doctorProfile.specialization": searchPattern },
            { "doctorProfile.department": searchPattern },
            { "doctorProfile.hospital": searchPattern },
          ],
        },
      });
    }

    pipeline.push(
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $facet: {
          metadata: [{ $count: "total" }],
          doctors: [
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                name: 1,
                email: 1,
                role: 1,
                phone: 1,
                hospital: 1,
                profilePic: 1,
                createdAt: 1,
                updatedAt: 1,
                doctorProfile: {
                  _id: "$doctorProfile._id",
                  specialization: "$doctorProfile.specialization",
                  department: "$doctorProfile.department",
                  experience: "$doctorProfile.experience",
                  mobileNo: "$doctorProfile.mobileNo",
                  hospital: "$doctorProfile.hospital",
                  profilePic: "$doctorProfile.profilePic",
                  status: "$doctorProfile.status",
                  verificationStatus: "$doctorProfile.verificationStatus",
                  isAvailable: "$doctorProfile.isAvailable",
                  totalAppointments: "$doctorProfile.totalAppointments",
                },
              },
            },
          ],
        },
      }
    );
    const [result = { metadata: [], doctors: [] }] = await User.aggregate(pipeline);
    const total = result.metadata[0]?.total || 0;
    const doctors = result.doctors;

    res.status(200).json({
      success: true,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      doctors,
    });
});

export const generatePlatformReport = asyncHandler(async (req, res) => {
    const [
      totalDoctors,
      pendingDoctors,
      approvedDoctors,
      rejectedDoctors,
      suspendedDoctors,
      totalPatients,
      totalAppointments,
      completedAppointments,
      pendingAppointments,
      cancelledAppointments,
      noShowAppointments,
    ] = await Promise.all([
      Doctor.countDocuments({}),
      Doctor.countDocuments({ verificationStatus: "pending" }),
      Doctor.countDocuments({
        $or: [{ verificationStatus: "approved" }, { verificationStatus: { $exists: false } }],
      }),
      Doctor.countDocuments({ verificationStatus: "rejected" }),
      Doctor.countDocuments({ verificationStatus: "suspended" }),
      Patient.countDocuments({}),
      Appointment.countDocuments({}),
      Appointment.countDocuments({ status: "completed" }),
      Appointment.countDocuments({ status: "pending" }),
      Appointment.countDocuments({ status: "cancelled" }),
      Appointment.countDocuments({ status: "no-show" }),
    ]);

    const report = {
      generatedAt: new Date(),
      doctors: {
        total: totalDoctors,
        pending: pendingDoctors,
        approved: approvedDoctors,
        rejected: rejectedDoctors,
        suspended: suspendedDoctors,
      },
      patients: {
        total: totalPatients,
      },
      appointments: {
        total: totalAppointments,
        completed: completedAppointments,
        pending: pendingAppointments,
        cancelled: cancelledAppointments,
        noShow: noShowAppointments,
      },
    };

    res.status(200).json({
      success: true,
      report,
    });
});





// DELETE USER (ADMIN ONLY)
export const deleteUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.userId);

    if (!user) {
      throw new NotFoundError("User not found");
    }

    if (user.role === "admin") {
      throw new ForbiddenError("Administrator accounts cannot be deleted from user management");
    }

    if (user.role === "doctor") {
      const doctor = await Doctor.findOne({ user: user._id }).select("_id");
      if (doctor && await Appointment.exists({ doctor: doctor._id })) {
        throw new ConflictError("Doctor accounts with appointment history cannot be deleted; deactivate the doctor instead");
      }
      if (doctor) {
        await Schedule.deleteMany({ doctor: doctor._id });
        await Doctor.deleteOne({ _id: doctor._id });
      }
    }

    if (user.role === "patient") {
      const patient = await Patient.findOne({ user: user._id });
      if (patient && await Appointment.exists({ patient: patient._id })) {
        throw new ConflictError("Patient accounts with appointment history cannot be deleted");
      }
      const hasMedicalRecordData = patient && [
        patient.medicalHistory,
        patient.allergies,
        patient.currentMedications,
        patient.emergencyContact?.name,
        patient.emergencyContact?.relationship,
        patient.emergencyContact?.phone,
        patient.insuranceDetails?.provider,
        patient.insuranceDetails?.policyNumber,
        patient.insuranceDetails?.groupNumber,
      ].some((value) => typeof value === "string" && value.trim().length > 0);
      if (hasMedicalRecordData) {
        throw new ConflictError("Patient accounts with medical record data cannot be deleted");
      }
      if (patient) await Patient.deleteOne({ _id: patient._id });
    }

    await User.deleteOne({ _id: user._id });
    await recordAdminAudit({
      actorId: req.user._id,
      action: "user.deleted",
      targetType: "user",
      targetId: user._id,
    });
    res.status(200).json({
      success: true,
      message: "User and unreferenced profile records deleted successfully",
    });
});



// ===================== ADMIN DASHBOARD STATS =====================
// GET ADMIN DASHBOARD STATS
export const getAdminDashboardStats = asyncHandler(async (req, res) => {
    const { startOfDay, startOfTomorrow } = getTodayRange();
    const todayAppointments = { appointmentDate: { $gte: startOfDay, $lt: startOfTomorrow } };
    const [doctorsCount, patientsCount, appointmentsToday, durationResult] = await Promise.all([
      Doctor.countDocuments({}),
      Patient.countDocuments({}),
      Appointment.countDocuments(todayAppointments),
      Appointment.aggregate(buildAppointmentDurationPipeline({
        ...todayAppointments,
        status: "completed",
      })),
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalPatients: patientsCount,
        totalDoctors: doctorsCount,
        appointmentsToday,
        avgAppointmentDurationMinutes: Math.round(durationResult[0]?.average || 0),
      },
    });
});

// ===================== ADMIN ANALYTICS =====================

export const getAdminAnalytics = asyncHandler(async (req, res) => {
    const { startOfDay: todayStart, startOfTomorrow } = getTodayRange();
    const weeklyStart = new Date(todayStart);
    weeklyStart.setDate(weeklyStart.getDate() - 6);
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

    const [
      statusCounts,
      durationResult,
      doctorPerformance,
      weeklyCounts,
    ] = await Promise.all([
      Appointment.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Appointment.aggregate(buildAppointmentDurationPipeline({ status: "completed" })),
      Appointment.aggregate([
        { $group: { _id: "$doctor", appointments: { $sum: 1 } } },
        { $sort: { appointments: -1, _id: 1 } },
        { $limit: 7 },
        {
          $lookup: {
            from: Doctor.collection.name,
            localField: "_id",
            foreignField: "_id",
            as: "doctor",
          },
        },
        { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: User.collection.name,
            localField: "doctor.user",
            foreignField: "_id",
            as: "user",
          },
        },
        {
          $project: {
            _id: 0,
            name: { $ifNull: [{ $arrayElemAt: ["$user.name", 0] }, "Unknown"] },
            appointments: 1,
          },
        },
      ]),
      Appointment.aggregate([
        {
          $match: {
            appointmentDate: { $gte: weeklyStart, $lt: startOfTomorrow },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$appointmentDate",
                timezone: timeZone,
              },
            },
            appointments: { $sum: 1 },
          },
        },
      ]),
    ]);

    const countsByStatus = new Map(statusCounts.map(({ _id, count }) => [_id, count]));
    const weeklyCountsByDate = new Map(weeklyCounts.map(({ _id, appointments }) => [_id, appointments]));
    const weeklyData = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weeklyStart);
      date.setDate(weeklyStart.getDate() + index);
      const key = formatLocalDateKey(date);
      return {
        date: key,
        name: date.toLocaleDateString("en-US", { weekday: "short" }),
        appointments: weeklyCountsByDate.get(key) || 0,
      };
    });

    res.status(200).json({
      success: true,
      analytics: {
        stats: {
          totalAppointments: [...countsByStatus.values()].reduce((sum, count) => sum + count, 0),
          completedAppointments: countsByStatus.get("completed") || 0,
          pendingAppointments: countsByStatus.get("pending") || 0,
          confirmedAppointments: countsByStatus.get("confirmed") || 0,
          cancelledAppointments: countsByStatus.get("cancelled") || 0,
          noShowAppointments: countsByStatus.get("no-show") || 0,
          avgAppointmentDurationMinutes: Math.round(durationResult[0]?.average || 0),
        },
        weeklyAppointments: weeklyData,
        doctorPerformance: doctorPerformance.map((doctor) => ({
          name: doctor.name || "Unknown",
          appointments: doctor.appointments,
        })),
      },
    });
});

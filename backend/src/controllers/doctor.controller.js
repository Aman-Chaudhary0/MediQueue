import Doctor from "../models/docter.model.js";
import User from "../models/user.model.js";
import Appointment from "../models/appointment.model.js";
import Schedule from "../models/Schedule.model.js";
import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadImageToImageKit } from "../utils/uploadImage.js";
import { recordAdminAudit } from "../utils/adminAudit.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../utils/errors.js";

const doctorProfileFields = new Set([
  "specialization",
  "department",
  "experience",
  "mobileNo",
  "hospital",
  "consultationFee",
  "qualifications",
  "bio",
  "profilePic",
]);

// CREATE DOCTOR PROFILE (by admin)
export const createDoctorProfile = asyncHandler(async (req, res) => {
    const {
      userId,
      specialization,
      department,
      experience,
      mobileNo,
      hospital,
      consultationFee,
      qualifications = [],
      bio = "",
      profilePic = null,
    } = req.body;

    // Validation
    if (
      !userId ||
      !specialization ||
      !department ||
      experience == null ||
      !mobileNo ||
      !hospital ||
      consultationFee == null
    ) {
      throw new ValidationError("Please provide all required fields");
    }

    // Check if user exists and is a doctor
    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    if (user.role !== "doctor") {
      throw new ValidationError("User is not a doctor");
    }

    // Check if doctor profile already exists
    const existingDoctor = await Doctor.findOne({ user: userId });
    if (existingDoctor) {
      throw new ConflictError("Doctor profile already exists for this user");
    }

    // Create doctor profile
    const doctor = await Doctor.create({
      user: userId,
      specialization,
      department,
      experience,
      mobileNo,
      hospital,
      consultationFee,
      qualifications,
      bio,
      profilePic,
      status: "inactive",
      isAvailable: false,
      verificationStatus: "pending",
    });

    await recordAdminAudit({
      actorId: req.user._id,
      action: "doctor.profile_created",
      targetType: "doctor",
      targetId: doctor._id,
    });

    // Populate user data
    await doctor.populate("user", "name email");

    res.status(201).json({
      success: true,
      message: "Doctor profile created successfully",
      doctor,
    });
});




// GET DOCTOR PROFILE
export const getDoctorProfile = asyncHandler(async (req, res) => {
    const { doctorId } = req.params;

    // Hardening: prevent ObjectId cast errors for special route tokens like "me"
    if (doctorId === "me") {
      throw new ValidationError("Invalid doctorId: 'me' (use GET/PUT /api/doctor/me)");
    }

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      throw new ValidationError("Invalid doctorId");
    }

    const doctor = await Doctor.findById(doctorId).populate(
      "user",
      "name email"
    );

    if (!doctor) {
      throw new NotFoundError("Doctor not found");
    }

    res.status(200).json({
      success: true,
      doctor,
    });
});




// GET CURRENT DOCTOR PROFILE (for logged-in doctor)
export const getCurrentDoctorProfile = asyncHandler(async (req, res) => {
    const doctor = await Doctor.findOne({ user: req.user._id }).populate(
      "user",
      "name email"
    );

    if (!doctor) {
      throw new NotFoundError(
        "Doctor profile not found for this account. An admin must create the doctor profile first (POST /api/doctor with required fields)."
      );
    }

    res.status(200).json({
      success: true,
      doctor,
    });
});




// GET ALL DOCTORS
export const getAllDoctors = asyncHandler(async (req, res) => {
    const { specialization, department, hospital, status } = req.query;

    // Build filter object
    const filter = {
      $or: [
        { verificationStatus: "approved" },
        { verificationStatus: { $exists: false } },
      ],
    };
    if (specialization) filter.specialization = new RegExp(specialization, "i");
    if (department) filter.department = new RegExp(department, "i");
    if (hospital) filter.hospital = new RegExp(hospital, "i");
    if (status) filter.status = status;

    const doctors = await Doctor.find(filter)
      .populate("user", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      totalDoctors: doctors.length,
      doctors,
    });
});




// UPDATE DOCTOR PROFILE (by id, admin:any doctor, doctor:self only)
export const updateDoctorProfile = asyncHandler(async (req, res) => {
    const { doctorId } = req.params;
    const updates = Object.fromEntries(
      Object.entries(req.body).filter(([field]) => doctorProfileFields.has(field))
    );

    // If someone accidentally hits PUT /api/doctor/me on this route,
    // prevent Cast-to-ObjectId errors.
    if (doctorId === "me") {
      throw new ValidationError("Invalid doctorId: 'me' (use PUT /api/doctor/me)");
    }

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      throw new ValidationError("Invalid doctorId");
    }

    const existingDoctor = await Doctor.findById(doctorId).populate("user", "role");
    if (!existingDoctor) {
      throw new NotFoundError("Doctor not found");
    }

    // If caller is a doctor, they can update only their own profile
    if (req.user?.role === "doctor" || req.user?.role === "patient") {
      if (String(existingDoctor.user?._id) !== String(req.user?._id)) {
        throw new ForbiddenError("You can only update your own doctor profile");
      }
    }

    const doctor = await Doctor.findByIdAndUpdate(doctorId, updates, {
      returnDocument: "after",
      runValidators: true,
    }).populate("user", "name email");

    if (req.user.role === "admin" && Object.keys(updates).length > 0) {
      await recordAdminAudit({
        actorId: req.user._id,
        action: "doctor.profile_updated",
        targetType: "doctor",
        targetId: doctor._id,
      });
    }

    res.status(200).json({
      success: true,
      message: "Doctor profile updated successfully",
      doctor,
    });
});




// UPDATE CURRENT DOCTOR PROFILE (PUT /me)
export const updateCurrentDoctorProfile = asyncHandler(async (req, res) => {
    const doctor = await Doctor.findOne({ user: req.user._id });

    if (!doctor) {
      throw new NotFoundError("Doctor profile not found");
    }

    // Build doctor updates from request body
    const doctorUpdates = {};
    if (typeof req.body.specialization !== "undefined") doctorUpdates.specialization = req.body.specialization;
    if (typeof req.body.department !== "undefined") doctorUpdates.department = req.body.department;
    if (typeof req.body.experience !== "undefined") doctorUpdates.experience = req.body.experience;
    if (typeof req.body.mobileNo !== "undefined") doctorUpdates.mobileNo = req.body.mobileNo;
    if (typeof req.body.consultationFee !== "undefined") doctorUpdates.consultationFee = req.body.consultationFee;
    if (typeof req.body.hospital !== "undefined") doctorUpdates.hospital = req.body.hospital;
    if (typeof req.body.bio !== "undefined") doctorUpdates.bio = req.body.bio;
    // Update profile pic if a file is provided
    if (req.file) {
      doctorUpdates.profilePic = await uploadImageToImageKit(req.file);
    }

    // Apply updates
    if (Object.keys(doctorUpdates).length > 0) {
      await Doctor.updateOne({ _id: doctor._id }, { $set: doctorUpdates });
    }

    const updatedDoctor = await Doctor.findById(doctor._id).populate("user", "name email");

    res.status(200).json({
      success: true,
      message: "Doctor profile updated successfully",
      doctor: updatedDoctor,
    });
});




// UPDATE DOCTOR STATUS
export const updateDoctorStatus = asyncHandler(async (req, res) => {
    const { doctorId } = req.params;
    const { status } = req.body;

    const currentDoctor = await Doctor.findById(doctorId);
    if (!currentDoctor) throw new NotFoundError("Doctor not found");

    const verificationStatus = currentDoctor.verificationStatus || "approved";
    if (status !== "inactive" && verificationStatus !== "approved") {
      await recordAdminAudit({
        actorId: req.user._id,
        action: `doctor.status_${status}`,
        targetType: "doctor",
        targetId: currentDoctor._id,
        outcome: "failure",
      });
      throw new ConflictError("Only approved doctors can be activated or placed on leave");
    }

    const currentStatus = currentDoctor.status || "active";
    const result = await Doctor.updateOne(
      {
        _id: currentDoctor._id,
        status: currentStatus === "active" ? { $in: ["active", null] } : currentStatus,
        verificationStatus: verificationStatus === "approved"
          ? { $in: ["approved", null] }
          : verificationStatus,
        isAvailable: currentDoctor.isAvailable === true
          ? { $in: [true, null] }
          : currentDoctor.isAvailable,
      },
      {
        $set: {
          status,
          isAvailable: status === "active",
        },
      },
      { runValidators: true }
    );

    if (result.matchedCount !== 1) {
      await recordAdminAudit({
        actorId: req.user._id,
        action: `doctor.status_${status}`,
        targetType: "doctor",
        targetId: currentDoctor._id,
        outcome: "failure",
      });
      throw new ConflictError("Doctor status changed before this action completed");
    }
    const doctor = await Doctor.findById(doctorId).populate("user", "name email");

    await recordAdminAudit({
      actorId: req.user._id,
      action: `doctor.status_${status}`,
      targetType: "doctor",
      targetId: doctor._id,
    });

    res.status(200).json({
      success: true,
      message: "Doctor status updated successfully",
      doctor,
    });
});




// DELETE DOCTOR
export const deleteDoctor = asyncHandler(async (req, res) => {
    const { doctorId } = req.params;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) throw new NotFoundError("Doctor not found");

    if (await Appointment.exists({ doctor: doctor._id })) {
      await recordAdminAudit({
        actorId: req.user._id,
        action: "doctor.deleted",
        targetType: "doctor",
        targetId: doctor._id,
        outcome: "failure",
      });
      throw new ConflictError("Doctors with appointment history cannot be deleted; deactivate the doctor instead");
    }

    await Schedule.deleteMany({ doctor: doctor._id });
    await Doctor.deleteOne({ _id: doctor._id });
    await User.deleteOne({ _id: doctor.user, role: "doctor" });
    await recordAdminAudit({
      actorId: req.user._id,
      action: "doctor.deleted",
      targetType: "doctor",
      targetId: doctor._id,
    });
    res.status(200).json({
      success: true,
      message: "Doctor and unreferenced profile records deleted successfully",
    });
});





// SEARCH DOCTORS
export const searchDoctors = asyncHandler(async (req, res) => {
    const { query } = req.query;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    if (!query) {
      throw new ValidationError("Please provide a search query");
    }

    const filter = {
      $and: [
        {
          $or: [
            { verificationStatus: "approved" },
            { verificationStatus: { $exists: false } },
          ],
        },
        {
          $or: [
            { specialization: new RegExp(query, "i") },
            { department: new RegExp(query, "i") },
            { hospital: new RegExp(query, "i") },
          ],
        },
      ],
    };

    const total = await Doctor.countDocuments(filter);
    const doctors = await Doctor.find(filter)
      .populate("user", "name email")
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      results: doctors.length,
      doctors,
    });
});

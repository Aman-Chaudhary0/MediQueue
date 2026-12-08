// Patient profile update + create/get
import Patient from "../models/patient.model.js";
import User from "../models/user.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";
import { uploadImageToImageKit } from "../utils/uploadImage.js";


// GET LOGGED IN PATIENT PROFILE
export const getMyPatient = asyncHandler(async (req, res) => {
    const patient = await Patient.findOne({ user: req.user._id }).populate("user", "name email");
    if (!patient) {
      throw new NotFoundError("Patient not found for this user");
    }
    return res.status(200).json({
      success: true,
      patient,
    });
});






// CREATE PATIENT
export const createPatient = asyncHandler(async (req, res) => {
    const { 
      age, 
      mobileNo, 
      gender, 
      profilepic,
      medicalHistory,
      allergies,
      currentMedications,
      emergencyContact,
      insuranceDetails
    } = req.body;

    // req.user comes from auth middleware
    const patient = await Patient.create({
      user: req.user._id,
      age,
      mobileNo,
      gender,
      profilepic,
      medicalHistory: medicalHistory || "",
      allergies: allergies || "",
      currentMedications: currentMedications || "",
      emergencyContact: emergencyContact || {},
      insuranceDetails: insuranceDetails || {}
    });

    res.status(201).json({
      success: true,
      message: "Patient created successfully",
      patient,
    });
});





// GET ALL PATIENTS
export const getPatients = asyncHandler(async (req, res) => {
    const patients = await Patient.find()
      .populate("user", "name email");

    res.status(200).json({
      success: true,
      patients,
    });
});





// GET SINGLE PATIENT
export const getPatient = asyncHandler(async (req, res) => {
    const patient = await Patient.findById(req.params.id);

    if (!patient) {
      throw new NotFoundError("Patient not found");
    }

    if (
      req.user.role !== "admin" &&
      String(patient.user) !== String(req.user._id)
    ) {
      throw new ForbiddenError("You can only view your own patient profile");
    }

    await patient.populate("user", "name email");

    res.status(200).json({
      success: true,
      patient,
    });
});





// UPDATE PATIENT
export const updatePatient = asyncHandler(async (req, res) => {
    const patient = await Patient.findOne({ _id: req.params.id, user: req.user._id });

    if (!patient) {
      throw new NotFoundError("Patient not found for this user");
    }

    // Build patient updates from request body (frontend sends: age, fullname, gender, mobileno, and profile fields)
    const patientUpdates = {};
    if (typeof req.body.age !== "undefined" && req.body.age !== "") {
      patientUpdates.age = Number(req.body.age);
    }
    if (typeof req.body.gender !== "undefined") patientUpdates.gender = req.body.gender;
    if (typeof req.body.mobileno !== "undefined") patientUpdates.mobileNo = req.body.mobileno;
    else if (typeof req.body.mobileNo !== "undefined") patientUpdates.mobileNo = req.body.mobileNo;
    if (typeof req.body.medicalHistory !== "undefined") patientUpdates.medicalHistory = req.body.medicalHistory;
    if (typeof req.body.allergies !== "undefined") patientUpdates.allergies = req.body.allergies;
    if (typeof req.body.currentMedications !== "undefined") patientUpdates.currentMedications = req.body.currentMedications;
    if (req.body.emergencyContact) {
      for (const field of ["name", "relationship", "phone"]) {
        if (typeof req.body.emergencyContact[field] !== "undefined") {
          patientUpdates[`emergencyContact.${field}`] = req.body.emergencyContact[field];
        }
      }
    }
    if (req.body.insuranceDetails) {
      for (const field of ["provider", "policyNumber", "groupNumber"]) {
        if (typeof req.body.insuranceDetails[field] !== "undefined") {
          patientUpdates[`insuranceDetails.${field}`] = req.body.insuranceDetails[field];
        }
      }
    }

    // Update profile pic if a file is provided
    if (req.file) {
      patientUpdates.profilepic = await uploadImageToImageKit(req.file);
    }

    // Update related user (fullname -> user.name)
    const userUpdates = {};
    if (typeof req.body.fullname !== "undefined") userUpdates.name = req.body.fullname;

    // Apply updates
    if (Object.keys(patientUpdates).length > 0) {
      await Patient.updateOne({ _id: patient._id }, { $set: patientUpdates }, { runValidators: true });
    }

    if (Object.keys(userUpdates).length > 0) {
      await User.updateOne({ _id: patient.user }, { $set: userUpdates }, { runValidators: true });
    }

    const updatedPatient = await Patient.findById(patient._id).populate("user", "name email");

    res.status(200).json({
      success: true,
      message: "Patient updated",
      patient: updatedPatient,
    });
});





// DELETE PATIENT
export const deletePatient = asyncHandler(async (req, res) => {
    const patient = await Patient.findById(req.params.id);

    if (!patient) {
      throw new NotFoundError("Patient not found");
    }

    if (
      req.user.role !== "admin" &&
      String(patient.user) !== String(req.user._id)
    ) {
      throw new ForbiddenError("You can only delete your own patient profile");
    }

    await patient.deleteOne();

    res.status(200).json({
      success: true,
      message: "Patient deleted",
    });
});

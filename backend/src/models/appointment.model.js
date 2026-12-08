import mongoose from "mongoose";

const prescribedMedicationSchema = new mongoose.Schema(
  {
    medicationName: {
      type: String,
      required: [true, "Medication name is required"],
      trim: true,
      maxlength: [200, "Medication name cannot exceed 200 characters"],
    },
    dosage: {
      type: String,
      required: [true, "Dosage is required"],
      trim: true,
      maxlength: [100, "Dosage cannot exceed 100 characters"],
    },
    frequency: {
      type: String,
      required: [true, "Frequency is required"],
      trim: true,
      maxlength: [100, "Frequency cannot exceed 100 characters"],
    },
    duration: {
      type: String,
      required: [true, "Duration is required"],
      trim: true,
      maxlength: [100, "Duration cannot exceed 100 characters"],
    },
    instructions: {
      type: String,
      trim: true,
      default: "",
      maxlength: [500, "Medication instructions cannot exceed 500 characters"],
    },
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Patient is required"],
      index: true,
    },

    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: [true, "Doctor is required"],
      index: true,
    },

    appointmentDate: {
      type: Date,
      required: [true, "Appointment date is required"],
      index: true,
    },

    startTime: {
      type: String,
      required: [true, "Start time is required"],
      trim: true,
    },

    endTime: {
      type: String,
      required: [true, "End time is required"],
      trim: true,
    },

    reason: {
      type: String,
      trim: true,
      default: "",
      maxlength: [500, "Reason cannot exceed 500 characters"],
    },

    notes: {
      type: String,
      trim: true,
      default: "",
      maxlength: [1000, "Notes cannot exceed 1000 characters"],
    },

    status: {
      type: String,
      enum: {
        values: ["pending", "confirmed", "completed", "cancelled", "no-show"],
        message: "Status must be pending, confirmed, completed, cancelled, or no-show",
      },
      default: "pending",
      index: true,
    },

    tokenNumber: {
      type: String,
      default: null,
    },

    slotReserved: {
      type: Boolean,
      default: false,
    },

    // Cancellation
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: [500, "Cancellation reason cannot exceed 500 characters"],
    },
    cancelledBy: {
      type: String,
      enum: ["patient", "doctor", "admin", null],
      default: null,
    },
    // Refund: tracks whether a refund is applicable/issued
    refundStatus: {
      type: String,
      enum: ["not_applicable", "pending", "issued", "rejected"],
      default: "not_applicable",
    },

    // Rescheduling
    rescheduledFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
    rescheduledTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
    rescheduledAt: {
      type: Date,
      default: null,
    },

    // No-show
    noShow: {
      type: Boolean,
      default: false,
    },
    noShowMarkedAt: {
      type: Date,
      default: null,
    },

    // Reminder
    reminderSentAt: {
      type: Date,
      default: null,
    },
    reminderSendingAt: {
      type: Date,
      default: null,
    },

    // Rating & Review (patient submits after completion)
    rating: {
      type: Number,
      min: [1, "Rating must be at least 1"],
      max: [5, "Rating cannot exceed 5"],
      validate: {
        validator: (value) => value === null || Number.isInteger(value),
        message: "Rating must be an integer",
      },
      default: null,
    },
    review: {
      type: String,
      trim: true,
      default: "",
      maxlength: [1000, "Review cannot exceed 1000 characters"],
    },
    reviewSubmittedAt: {
      type: Date,
      default: null,
    },

    // Consultation Notes
    consultationNotes: {
      type: String,
      trim: true,
      default: "",
      maxlength: [2000, "Consultation notes cannot exceed 2000 characters"],
    },

    diagnosis: {
      type: String,
      trim: true,
      default: "",
      maxlength: [1000, "Diagnosis cannot exceed 1000 characters"],
    },

    prescription: {
      type: String,
      trim: true,
      default: "",
      maxlength: [2000, "Prescription cannot exceed 2000 characters"],
    },

    prescribedMedications: {
      type: [prescribedMedicationSchema],
      default: [],
    },

    followUpRequired: {
      type: Boolean,
      default: false,
    },

    followUpNotes: {
      type: String,
      trim: true,
      default: "",
      maxlength: [1000, "Follow-up notes cannot exceed 1000 characters"],
    },
  },
  { timestamps: true }
);

appointmentSchema.index({ doctor: 1, appointmentDate: 1 });
appointmentSchema.index({ patient: 1, appointmentDate: -1 });
appointmentSchema.index(
  { doctor: 1, appointmentDate: 1, startTime: 1 },
  {
    name: "unique_reserved_doctor_slot",
    unique: true,
    partialFilterExpression: { slotReserved: true },
  }
);
appointmentSchema.index(
  { doctor: 1, appointmentDate: 1, tokenNumber: 1 },
  {
    name: "unique_reserved_daily_token",
    unique: true,
    partialFilterExpression: { slotReserved: true },
  }
);

const Appointment = mongoose.model("Appointment", appointmentSchema);

export default Appointment;

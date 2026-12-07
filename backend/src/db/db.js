import mongoose from 'mongoose';
import Appointment from '../models/appointment.model.js';
import AdminAuditLog from '../models/adminAuditLog.model.js';

// DATABASE CONNECTION
async function connectDB() {
    await mongoose.connect(process.env.MONGO_URI);
    await Appointment.init();
    await AdminAuditLog.init();
    console.log("Database connected successfully");
}

export default connectDB;
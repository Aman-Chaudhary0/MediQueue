import mongoose from 'mongoose';
import Appointment from '../models/appointment.model.js';

// DATABASE CONNECTION
async function connectDB() {
    await mongoose.connect(process.env.MONGO_URI);
    await Appointment.init();
    console.log("Database connected successfully");
}

export default connectDB;
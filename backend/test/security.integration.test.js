import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import test from "node:test";
import { WebSocket } from "ws";
import axios from "axios";

const testMongoUri = process.env.TEST_MONGO_URI;

test(
  "security boundaries hold against an isolated local MongoDB",
  { skip: !testMongoUri },
  async () => {
    const mongoUrl = new URL(testMongoUri);
    assert.equal(mongoUrl.protocol, "mongodb:");
    assert.ok(["localhost", "127.0.0.1"].includes(mongoUrl.hostname));
    assert.equal(mongoUrl.pathname, "/mediqueue_security_test");

    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "integration-test-access-secret";
    process.env.JWT_REFRESH_SECRET = "integration-test-refresh-secret";
    process.env.OTP_HASH_SECRET = "integration-test-otp-hash-secret";
    process.env.FRONTEND_URL = "http://localhost:5173";

    const mongoose = (await import("mongoose")).default;
    const { default: app } = await import("../src/app.js");
    const { default: User } = await import("../src/models/user.model.js");
    const { default: Patient } = await import("../src/models/patient.model.js");
    const { default: Doctor } = await import("../src/models/docter.model.js");
    const { default: Appointment } = await import("../src/models/appointment.model.js");
    const { default: Schedule } = await import("../src/models/Schedule.model.js");
    const { default: OtpRegistration } = await import("../src/models/otp.model.js");
    const { default: AdminAuditLog } = await import("../src/models/adminAuditLog.model.js");
    const { generateAccessToken } = await import("../src/utils/generateToken.js");
    const { generateNumericOtp, hashOtp } = await import("../src/utils/otp.js");
    const { hashPassword } = await import("../src/utils/password.js");

    try {
      await mongoose.connect(testMongoUri);
      await Appointment.init();
      await AdminAuditLog.init();
    } catch (error) {
      await mongoose.disconnect();
      throw error;
    }
    const runId = randomBytes(8).toString("hex");
    const emails = {
      patientA: `security-${runId}-patient-a@example.test`,
      patientB: `security-${runId}-patient-b@example.test`,
      doctorA: `security-${runId}-doctor-a@example.test`,
      doctorB: `security-${runId}-doctor-b@example.test`,
      admin: `security-${runId}-admin@example.test`,
      otpPatient: `security-${runId}-otp-patient@example.test`,
      otpDoctor: `security-${runId}-otp-doctor@example.test`,
      otpAdminDoctor: `security-${runId}-otp-admin-doctor@example.test`,
      otpAttempts: `security-${runId}-otp-attempts@example.test`,
      otpExpired: `security-${runId}-otp-expired@example.test`,
      otpAdminDeliveryFailure: `security-${runId}-otp-admin-delivery-failure@example.test`,
      managedDoctor: `security-${runId}-managed-doctor@example.test`,
      profileDoctor: `security-${runId}-profile-doctor@example.test`,
      removableDoctor: `security-${runId}-removable-doctor@example.test`,
      directDeleteDoctor: `security-${runId}-direct-delete-doctor@example.test`,
      protectedPatient: `security-${runId}-protected-patient@example.test`,
    };
    const allEmails = Object.values(emails);

    let server;
    let wss;
    const socketClients = [];
    try {
      const password = "StrongPass1!";
      const passwordHash = await hashPassword(password);
      const [patientUserA, patientUserB, doctorUserA, doctorUserB, adminUser] =
        await User.create([
          { name: "Patient A", email: emails.patientA, password: passwordHash, role: "patient" },
          { name: "Patient B", email: emails.patientB, password: passwordHash, role: "patient" },
          { name: "Doctor A", email: emails.doctorA, password: passwordHash, role: "doctor" },
          { name: "Doctor B", email: emails.doctorB, password: passwordHash, role: "doctor" },
          { name: "Admin", email: emails.admin, password: passwordHash, role: "admin" },
        ]);

      const [patientA, patientB] = await Patient.create([
        { user: patientUserA._id, mobileNo: "5551234567" },
        { user: patientUserB._id, mobileNo: "5551234568" },
      ]);
      const [doctorA, doctorB] = await Doctor.create([
        {
          user: doctorUserA._id,
          status: "inactive",
          isAvailable: false,
          verificationStatus: "pending",
        },
        { user: doctorUserB._id },
      ]);

      const appointmentDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      appointmentDate.setHours(0, 0, 0, 0);
      const [appointmentA, appointmentB] = await Appointment.create([
        {
          patient: patientA._id,
          doctor: doctorA._id,
          appointmentDate,
          startTime: "9:00 AM",
          endTime: "9:30 AM",
        },
        {
          patient: patientB._id,
          doctor: doctorB._id,
          appointmentDate,
          startTime: "10:00 AM",
          endTime: "10:30 AM",
        },
      ]);

      const tokens = {
        patientA: generateAccessToken(patientUserA._id),
        patientB: generateAccessToken(patientUserB._id),
        doctorA: generateAccessToken(doctorUserA._id),
        doctorB: generateAccessToken(doctorUserB._id),
        admin: generateAccessToken(adminUser._id),
      };

      server = app.listen(0, "127.0.0.1");
      await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
      });
      const { attachQueueWebSocket } = await import("../src/websocket/queueSocket.js");
      wss = attachQueueWebSocket(server);
      const baseUrl = `http://127.0.0.1:${server.address().port}`;

      const request = async (path, { method = "GET", token, cookies, body } = {}) => {
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        if (cookies) {
          headers.Cookie = Object.entries(cookies)
            .map(([name, value]) => `${name}=${value}`)
            .join("; ");
        }
        if (body !== undefined) headers["Content-Type"] = "application/json";
        const response = await fetch(`${baseUrl}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const setCookie = response.headers.get("set-cookie") || "";
        const responseCookies = {};
        for (const name of ["accessToken", "refreshToken"]) {
          const value = setCookie.match(new RegExp(`${name}=([^;,]+)`))?.[1];
          if (value) responseCookies[name] = value;
        }
        return {
          status: response.status,
          data: await response.json(),
          cookies: responseCookies,
          setCookie,
        };
      };
      const requestMultipart = async (path, { method = "PUT", token, body }) => {
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const response = await fetch(`${baseUrl}${path}`, { method, headers, body });
        return { status: response.status, data: await response.json() };
      };
      const withEmailFailure = async (action) => {
        const originalNodeEnv = process.env.NODE_ENV;
        const originalAxiosPost = axios.post;
        process.env.NODE_ENV = "development";
        axios.post = async () => {
          throw new Error("Mock email transport failure");
        };
        try {
          return await action();
        } finally {
          axios.post = originalAxiosPost;
          process.env.NODE_ENV = originalNodeEnv;
        }
      };
      const connectSocket = (token, origin) =>
        new Promise((resolve, reject) => {
          const headers = {};
          if (token) headers.Cookie = `accessToken=${token}`;
          if (origin) headers.Origin = origin;
          const socket = new WebSocket(baseUrl.replace(/^http/, "ws") + "/ws", { headers });
          socketClients.push(socket);
          socket.on("error", () => {});
          socket.once("open", () => resolve({ socket, status: 101 }));
          socket.once("unexpected-response", (_request, response) => {
            response.resume();
            resolve({ socket, status: response.statusCode });
          });
          socket.once("error", reject);
        });
      const waitForSocketMessage = (socket, type, timeoutMs = 3000) =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            socket.off("message", onMessage);
            reject(new Error(`Timed out waiting for WebSocket message: ${type}`));
          }, timeoutMs);
          const onMessage = (raw) => {
            let message;
            try {
              message = JSON.parse(raw.toString());
            } catch {
              return;
            }
            if (message.type !== type) return;
            clearTimeout(timer);
            socket.off("message", onMessage);
            resolve(message);
          };
          socket.on("message", onMessage);
        });
      const formatTime = (date) => {
        const hours = date.getHours();
        return `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
      };
      const formatDateString = (date) => [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");
      const createQueueAppointment = async ({
        patient,
        doctor = doctorB,
        tokenNumber,
        startsInMinutes = 15,
        slotReserved = false,
      }) => {
        const start = new Date(Date.now() + startsInMinutes * 60 * 1000);
        const end = new Date(start.getTime() + 30 * 60 * 1000);
        const appointmentDate = new Date(start);
        appointmentDate.setHours(0, 0, 0, 0);
        return Appointment.create({
          patient: patient._id,
          doctor: doctor._id,
          appointmentDate,
          startTime: formatTime(start),
          endTime: formatTime(end),
          tokenNumber,
          status: "pending",
          slotReserved,
        });
      };

      assert.equal((await request("/api/patient", { token: tokens.patientA })).status, 403);
      assert.equal(
        (await request(`/api/patient/${patientB._id}`, { token: tokens.patientA })).status,
        403
      );
      assert.equal(
        (await request(`/api/patient/${patientA._id}`, { token: tokens.patientA })).status,
        200
      );
      assert.equal((await request("/api/patient", { token: tokens.admin })).status, 200);

      await Patient.updateOne(
        { _id: patientA._id },
        {
          $set: {
            medicalHistory: "PROFILE_HISTORY_KEEP",
            allergies: "PROFILE_ALLERGIES_KEEP",
            currentMedications: "PROFILE_MEDICATIONS_KEEP",
            "emergencyContact.name": "Existing Contact",
            "emergencyContact.relationship": "Sibling",
            "emergencyContact.phone": "5551234567",
            "insuranceDetails.provider": "Existing Provider",
            "insuranceDetails.policyNumber": "POLICY_KEEP",
            "insuranceDetails.groupNumber": "GROUP_KEEP",
          },
        },
        { runValidators: true }
      );
      const profileForm = new FormData();
      profileForm.set("fullname", "Patient A Updated");
      profileForm.set("emergencyContact", JSON.stringify({ phone: "5551234569" }));
      profileForm.set("insuranceDetails", JSON.stringify({ provider: "Updated Provider" }));
      profileForm.set("role", "admin");
      profileForm.set("password", "AttackerChangedPassword1!");
      const profileUpdate = await requestMultipart(`/api/patient/${patientA._id}`, {
        token: tokens.patientA,
        body: profileForm,
      });
      assert.equal(profileUpdate.status, 200);
      assert.equal(profileUpdate.data.patient.emergencyContact.name, "Existing Contact");
      assert.equal(profileUpdate.data.patient.emergencyContact.phone, "5551234569");
      assert.equal(profileUpdate.data.patient.insuranceDetails.provider, "Updated Provider");
      assert.equal(profileUpdate.data.patient.insuranceDetails.policyNumber, "POLICY_KEEP");
      assert.equal(profileUpdate.data.patient.medicalHistory, "PROFILE_HISTORY_KEEP");
      assert.equal(profileUpdate.data.patient.allergies, "PROFILE_ALLERGIES_KEEP");
      assert.equal(profileUpdate.data.patient.currentMedications, "PROFILE_MEDICATIONS_KEEP");
      const updatedProfileUser = await User.findById(patientUserA._id);
      assert.equal(updatedProfileUser.name, "Patient A Updated");
      assert.equal(updatedProfileUser.role, "patient");
      assert.equal(updatedProfileUser.password, passwordHash);
      assert.equal(
        (await request(`/api/patient/${patientB._id}`, {
          method: "PUT",
          token: tokens.patientA,
          body: { fullname: "Not My Profile" },
        })).status,
        404
      );
      assert.equal(
        (await request(`/api/patient/${patientA._id}`, {
          method: "PUT",
          token: tokens.patientA,
          body: { allergies: "x".repeat(501) },
        })).status,
        400
      );

      const initialPatientHistory = await request("/api/appointments/my-appointments", {
        token: tokens.patientA,
      });
      assert.equal(initialPatientHistory.status, 200);
      assert.ok(initialPatientHistory.data.appointments.some(
        (item) => String(item._id) === String(appointmentA._id)
      ));
      assert.equal(initialPatientHistory.data.appointments.some(
        (item) => String(item._id) === String(appointmentB._id)
      ), false);
      assert.ok(initialPatientHistory.data.appointments.every(
        (item) => String(item.patient) === String(patientA._id)
      ));
      for (let index = 1; index < initialPatientHistory.data.appointments.length; index += 1) {
        const previous = initialPatientHistory.data.appointments[index - 1];
        const current = initialPatientHistory.data.appointments[index];
        const previousDate = new Date(previous.appointmentDate).getTime();
        const currentDate = new Date(current.appointmentDate).getTime();
        assert.ok(
          previousDate > currentDate ||
          (previousDate === currentDate &&
            new Date(previous.createdAt).getTime() >= new Date(current.createdAt).getTime())
        );
      }
      assert.equal(
        (await request("/api/appointments/my-appointments", {
          token: tokens.patientB,
        })).data.appointments.some((item) => String(item._id) === String(appointmentA._id)),
        false
      );

      const bookingDate = new Date();
      bookingDate.setDate(bookingDate.getDate() + 7);
      bookingDate.setHours(0, 0, 0, 0);
      const bookingDateString = [
        bookingDate.getFullYear(),
        String(bookingDate.getMonth() + 1).padStart(2, "0"),
        String(bookingDate.getDate()).padStart(2, "0"),
      ].join("-");
      await Schedule.create({
        doctor: doctorB._id,
        dayOfWeek: bookingDate.getDay(),
        isAvailable: true,
        startTime: "9:00 AM",
        endTime: "12:00 PM",
        breaks: [{ startTime: "10:00 AM", endTime: "10:30 AM" }],
        slotDuration: 30,
        maxPatientsPerDay: 20,
      });

      const book = (token, body) =>
        request("/api/appointments/book", {
          method: "POST",
          token,
          body: {
            doctorId: doctorB._id,
            appointmentDate: bookingDateString,
            startTime: "9:00 AM",
            endTime: "9:30 AM",
            ...body,
          },
        });

      assert.equal((await book(undefined, {})).status, 401);
      assert.equal(
        (await request("/api/appointments/available-slots", {
          token: tokens.patientA,
        })).status,
        400
      );
      const slotsResponse = await request(
        `/api/appointments/available-slots?doctorId=${doctorB._id}&date=${bookingDateString}`,
        { token: tokens.patientA }
      );
      assert.equal(slotsResponse.status, 200);
      assert.ok(slotsResponse.data.availableSlots.some((slot) => slot.startTime === "9:00 AM"));
      assert.ok(!slotsResponse.data.availableSlots.some((slot) => slot.startTime === "10:00 AM"));
      assert.equal(
        (await book(tokens.patientA, { doctorId: doctorA._id })).status,
        409
      );

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayString = [
        yesterday.getFullYear(),
        String(yesterday.getMonth() + 1).padStart(2, "0"),
        String(yesterday.getDate()).padStart(2, "0"),
      ].join("-");
      assert.equal(
        (await request("/api/appointments/book", {
          method: "POST",
          token: tokens.patientA,
          body: {
            doctorId: doctorB._id,
            appointmentDate: yesterdayString,
            startTime: "9:00 AM",
            endTime: "9:30 AM",
          },
        })).status,
        400
      );
      assert.equal(
        (await book(tokens.patientA, {
          startTime: "25:00 AM",
          endTime: "25:30 AM",
        })).status,
        400
      );
      assert.equal(
        (await book(tokens.patientA, {
          startTime: "10:00 AM",
          endTime: "10:30 AM",
        })).status,
        409
      );
      const firstBooking = await withEmailFailure(() => book(tokens.patientA, {
        patientId: patientB._id,
        reason: "Routine visit",
        notes: "Booking fixture",
      }));
      assert.equal(firstBooking.status, 201);
      assert.equal(firstBooking.data.notificationStatus, "failed");
      assert.equal(String(firstBooking.data.appointment.patient._id), String(patientA._id));
      assert.equal(firstBooking.data.appointment.tokenNumber, "A1");
      assert.equal(firstBooking.data.appointment.slotReserved, true);
      assert.equal((await book(tokens.patientA, {})).status, 409);

      const concurrentBookings = await Promise.all([
        request("/api/appointments/book", {
          method: "POST",
          token: tokens.patientA,
          body: {
            doctorId: doctorB._id,
            appointmentDate: bookingDateString,
            startTime: "9:30 AM",
            endTime: "10:00 AM",
          },
        }),
        request("/api/appointments/book", {
          method: "POST",
          token: tokens.patientB,
          body: {
            doctorId: doctorB._id,
            appointmentDate: bookingDateString,
            startTime: "9:30 AM",
            endTime: "10:00 AM",
          },
        }),
      ]);
      assert.deepEqual(
        concurrentBookings.map((result) => result.status).sort(),
        [201, 409]
      );
      const concurrentWinner = concurrentBookings.find((result) => result.status === 201);
      assert.equal(concurrentWinner.data.appointment.tokenNumber, "A2");
      assert.equal(
        await Appointment.countDocuments({
          doctor: doctorB._id,
          appointmentDate: bookingDate,
          startTime: "9:30 AM",
          slotReserved: true,
        }),
        1
      );
      assert.equal(
        (await request("/api/appointments/book", {
          method: "POST",
          token: tokens.patientB,
          body: {
            doctorId: doctorB._id,
            appointmentDate: bookingDateString,
            startTime: "9:30 AM",
            endTime: "10:00 AM",
          },
        })).status,
        409
      );
      const initialReservations = await Appointment.find({
        doctor: doctorB._id,
        appointmentDate: bookingDate,
        slotReserved: true,
      }).select("tokenNumber");
      assert.equal(initialReservations.length, 2);
      assert.equal(new Set(initialReservations.map((appointment) => appointment.tokenNumber)).size, 2);

      assert.equal(
        (await request(`/api/appointments/${firstBooking.data.appointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "skipped" },
        })).status,
        400
      );
      assert.equal(
        (await request(`/api/appointments/${firstBooking.data.appointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "confirmed" },
        })).status,
        200
      );
      assert.equal(
        (await request(`/api/appointments/${firstBooking.data.appointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "pending" },
        })).status,
        400
      );
      assert.equal(
        (await request(`/api/appointments/${firstBooking.data.appointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "completed" },
        })).status,
        200
      );
      assert.equal(
        (await request(`/api/appointments/${firstBooking.data.appointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "cancelled" },
        })).status,
        400
      );

      const cancellationBooking = await book(tokens.patientA, {
        startTime: "10:30 AM",
        endTime: "11:00 AM",
      });
      assert.equal(cancellationBooking.status, 201);
      assert.equal(cancellationBooking.data.appointment.tokenNumber, "A3");
      const cancellationResponse = await withEmailFailure(() =>
        request(`/api/appointments/${cancellationBooking.data.appointment._id}/cancel`, {
          method: "PUT",
          token: tokens.patientA,
          body: { reason: "Test cancellation" },
        })
      );
      assert.equal(cancellationResponse.status, 200);
      assert.equal(cancellationResponse.data.notificationStatus, "failed");
      assert.equal(
        (await Appointment.findById(cancellationBooking.data.appointment._id)).slotReserved,
        false
      );
      assert.equal(
        (await request(`/api/appointments/${cancellationBooking.data.appointment._id}/cancel`, {
          method: "PUT",
          token: tokens.patientA,
          body: { reason: "Repeated cancellation" },
        })).status,
        409
      );

      const startedPatientAppointment = await Appointment.create({
        patient: patientA._id,
        doctor: doctorB._id,
        appointmentDate,
        startTime: "5:30 PM",
        endTime: "6:00 PM",
        tokenNumber: "PATIENT_STARTED",
        status: "confirmed",
        slotReserved: true,
      });
      assert.equal(
        (await request(`/api/appointments/${startedPatientAppointment._id}/cancel`, {
          method: "PUT",
          token: tokens.patientA,
          body: { reason: "Too late to cancel" },
        })).status,
        409
      );
      assert.equal(
        (await request(`/api/appointments/${startedPatientAppointment._id}/reschedule`, {
          method: "POST",
          token: tokens.patientA,
          body: {
            appointmentDate: bookingDateString,
            startTime: "9:00 AM",
            endTime: "9:30 AM",
          },
        })).status,
        409
      );
      const unchangedStartedPatientAppointment = await Appointment.findById(
        startedPatientAppointment._id
      );
      assert.equal(unchangedStartedPatientAppointment.status, "confirmed");
      assert.equal(unchangedStartedPatientAppointment.slotReserved, true);

      const releasedSlotBooking = await book(tokens.patientB, {
        startTime: "10:30 AM",
        endTime: "11:00 AM",
      });
      assert.equal(releasedSlotBooking.status, 201);
      assert.equal(releasedSlotBooking.data.appointment.tokenNumber, "A3");
      assert.equal(
        (await request(`/api/appointments/${releasedSlotBooking.data.appointment._id}/reschedule`, {
          method: "POST",
          token: tokens.patientB,
          body: {
            appointmentDate: bookingDateString,
            startTime: "9:00 AM",
            endTime: "9:30 AM",
          },
        })).status,
        409
      );
      assert.equal(
        (await Appointment.findById(releasedSlotBooking.data.appointment._id)).status,
        "pending"
      );
      const rescheduled = await withEmailFailure(() =>
        request(`/api/appointments/${releasedSlotBooking.data.appointment._id}/reschedule`, {
          method: "POST",
          token: tokens.patientB,
          body: {
            appointmentDate: bookingDateString,
            startTime: "11:30 AM",
            endTime: "12:00 PM",
          },
        })
      );
      assert.equal(rescheduled.status, 201);
      assert.equal(rescheduled.data.notificationStatus, "failed");
      assert.equal(rescheduled.data.appointment.tokenNumber, "A4");
      assert.equal(
        (await Appointment.findById(releasedSlotBooking.data.appointment._id)).slotReserved,
        false
      );
      const sameSlotReschedule = await request(
        `/api/appointments/${rescheduled.data.appointment._id}/reschedule`,
        {
          method: "POST",
          token: tokens.patientB,
          body: {
            appointmentDate: bookingDateString,
            startTime: "11:30 AM",
            endTime: "12:00 PM",
          },
        }
      );
      assert.equal(sameSlotReschedule.status, 200);
      const finalReservations = await Appointment.find({
        doctor: doctorB._id,
        appointmentDate: bookingDate,
        slotReserved: true,
      }).select("tokenNumber");
      assert.equal(new Set(finalReservations.map((appointment) => appointment.tokenNumber)).size, 3);

      const rescheduleTargetDate = new Date();
      rescheduleTargetDate.setDate(rescheduleTargetDate.getDate() + 14);
      rescheduleTargetDate.setHours(0, 0, 0, 0);
      const rescheduleSourceDate = new Date(rescheduleTargetDate);
      rescheduleSourceDate.setDate(rescheduleSourceDate.getDate() + 2);
      const rescheduleOriginals = await Appointment.create([
        {
          patient: patientA._id,
          doctor: doctorB._id,
          appointmentDate: rescheduleSourceDate,
          startTime: "3:00 PM",
          endTime: "3:30 PM",
          tokenNumber: "RS1",
          status: "pending",
          slotReserved: true,
        },
        {
          patient: patientB._id,
          doctor: doctorB._id,
          appointmentDate: rescheduleSourceDate,
          startTime: "3:30 PM",
          endTime: "4:00 PM",
          tokenNumber: "RS2",
          status: "pending",
          slotReserved: true,
        },
      ]);
      const simultaneousReschedules = await Promise.all([
        request(`/api/appointments/${rescheduleOriginals[0]._id}/reschedule`, {
          method: "POST",
          token: tokens.patientA,
          body: {
            appointmentDate: formatDateString(rescheduleTargetDate),
            startTime: "9:00 AM",
            endTime: "9:30 AM",
          },
        }),
        request(`/api/appointments/${rescheduleOriginals[1]._id}/reschedule`, {
          method: "POST",
          token: tokens.patientB,
          body: {
            appointmentDate: formatDateString(rescheduleTargetDate),
            startTime: "9:00 AM",
            endTime: "9:30 AM",
          },
        }),
      ]);
      assert.deepEqual(
        simultaneousReschedules.map((result) => result.status).sort(),
        [201, 409]
      );
      assert.equal(
        await Appointment.countDocuments({
          doctor: doctorB._id,
          appointmentDate: rescheduleTargetDate,
          startTime: "9:00 AM",
          slotReserved: true,
        }),
        1
      );
      const originalRescheduleStates = await Appointment.find({
        _id: { $in: rescheduleOriginals.map((appointment) => appointment._id) },
      }).sort({ tokenNumber: 1 });
      assert.deepEqual(
        originalRescheduleStates.map((appointment) => appointment.status).sort(),
        ["cancelled", "pending"]
      );
      assert.deepEqual(
        originalRescheduleStates.map((appointment) => appointment.slotReserved).sort(),
        [false, true]
      );

      const failingRescheduleOriginal = await Appointment.create({
        patient: patientA._id,
        doctor: doctorB._id,
        appointmentDate: rescheduleSourceDate,
        startTime: "4:00 PM",
        endTime: "4:30 PM",
        tokenNumber: "RS3",
        status: "pending",
        slotReserved: true,
      });
      const originalUpdateOne = Appointment.updateOne.bind(Appointment);
      Appointment.updateOne = async (filter, ...args) => {
        if (String(filter?._id) === String(failingRescheduleOriginal._id)) {
          throw new Error("Mock original reservation update failure");
        }
        return originalUpdateOne(filter, ...args);
      };
      let failedReschedule;
      try {
        const rollbackTargetDate = new Date(rescheduleTargetDate);
        rollbackTargetDate.setDate(rollbackTargetDate.getDate() + 1);
        failedReschedule = await request(
          `/api/appointments/${failingRescheduleOriginal._id}/reschedule`,
          {
            method: "POST",
            token: tokens.patientA,
            body: {
              appointmentDate: formatDateString(rollbackTargetDate),
              startTime: "9:00 AM",
              endTime: "9:30 AM",
            },
          }
        );
      } finally {
        Appointment.updateOne = originalUpdateOne;
      }
      assert.equal(failedReschedule.status, 500);
      assert.equal(
        (await Appointment.findById(failingRescheduleOriginal._id)).status,
        "pending"
      );
      assert.equal(
        await Appointment.countDocuments({ rescheduledFrom: failingRescheduleOriginal._id }),
        0
      );

      const uncertainRescheduleOriginal = await Appointment.create({
        patient: patientB._id,
        doctor: doctorB._id,
        appointmentDate: rescheduleSourceDate,
        startTime: "4:30 PM",
        endTime: "5:00 PM",
        tokenNumber: "RS4",
        status: "pending",
        slotReserved: true,
      });
      Appointment.updateOne = async (filter, ...args) => {
        if (String(filter?._id) === String(uncertainRescheduleOriginal._id)) {
          await originalUpdateOne(filter, ...args);
          throw new Error("Mock lost reschedule update response");
        }
        return originalUpdateOne(filter, ...args);
      };
      let recoveredReschedule;
      try {
        const recoveredTargetDate = new Date(rescheduleTargetDate);
        recoveredTargetDate.setDate(recoveredTargetDate.getDate() + 2);
        recoveredReschedule = await request(
          `/api/appointments/${uncertainRescheduleOriginal._id}/reschedule`,
          {
            method: "POST",
            token: tokens.patientB,
            body: {
              appointmentDate: formatDateString(recoveredTargetDate),
              startTime: "9:00 AM",
              endTime: "9:30 AM",
            },
          }
        );
      } finally {
        Appointment.updateOne = originalUpdateOne;
      }
      assert.equal(recoveredReschedule.status, 201);
      assert.equal(
        String((await Appointment.findById(uncertainRescheduleOriginal._id)).rescheduledTo),
        String(recoveredReschedule.data.appointment._id)
      );
      assert.equal(
        String(recoveredReschedule.data.appointment.rescheduledFrom),
        String(uncertainRescheduleOriginal._id)
      );

      const reminderAppointment = await Appointment.create({
        patient: patientA._id,
        doctor: doctorB._id,
        appointmentDate: rescheduleTargetDate,
        startTime: "10:00 AM",
        endTime: "10:30 AM",
        tokenNumber: "REMINDER1",
        status: "pending",
      });
      const originalAxiosPost = axios.post;
      let reminderEmailAttempts = 0;
      try {
        axios.post = async () => {
          reminderEmailAttempts += 1;
          throw new Error("Mock reminder delivery failure");
        };
        const failedReminder = await request(
          `/api/appointments/${reminderAppointment._id}/reminder`,
          { method: "POST", token: tokens.admin }
        );
        assert.equal(failedReminder.status, 500);
        const reminderAfterFailure = await Appointment.findById(reminderAppointment._id);
        assert.equal(reminderAfterFailure.reminderSentAt, null);
        assert.equal(reminderAfterFailure.reminderSendingAt, null);

        let finishReminderDelivery;
        axios.post = () => {
          reminderEmailAttempts += 1;
          return new Promise((resolve) => {
            finishReminderDelivery = () => resolve({ data: { messageId: "test-message" } });
          });
        };
        const reminderPromise = request(
          `/api/appointments/${reminderAppointment._id}/reminder`,
          { method: "POST", token: tokens.admin }
        );
        for (let attempt = 0; attempt < 50 && !finishReminderDelivery; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        assert.equal(typeof finishReminderDelivery, "function");
        const inFlightReminder = await request(
          `/api/appointments/${reminderAppointment._id}/reminder`,
          { method: "POST", token: tokens.admin }
        );
        assert.equal(inFlightReminder.status, 409);
        finishReminderDelivery();
        assert.equal((await reminderPromise).status, 200);
        assert.equal(
          (await Appointment.findById(reminderAppointment._id)).reminderSentAt instanceof Date,
          true
        );
        assert.equal(
          (await request(`/api/appointments/${reminderAppointment._id}/reminder`, {
            method: "POST",
            token: tokens.admin,
          })).status,
          409
        );
        assert.equal(reminderEmailAttempts, 2);
      } finally {
        axios.post = originalAxiosPost;
      }

      const liveQueueStart = new Date(Date.now() + 15 * 60 * 1000);
      const liveQueueEnd = new Date(liveQueueStart.getTime() + 30 * 60 * 1000);
      const liveQueueDate = new Date(liveQueueStart);
      liveQueueDate.setHours(0, 0, 0, 0);
      const liveQueueAppointment = await Appointment.create({
        patient: patientA._id,
        doctor: doctorB._id,
        appointmentDate: liveQueueDate,
        startTime: formatTime(liveQueueStart),
        endTime: formatTime(liveQueueEnd),
        tokenNumber: "A90",
        status: "pending",
        slotReserved: true,
      });
      const nextQueueAppointment = await createQueueAppointment({
        patient: patientB,
        tokenNumber: "A91",
        startsInMinutes: 45,
      });

      const patientQueueA = await request("/api/appointments/live-queue/status", {
        token: tokens.patientA,
      });
      assert.equal(patientQueueA.status, 200);
      assert.equal(patientQueueA.data.live, true);
      assert.equal(patientQueueA.data.yourPosition, 1);
      assert.deepEqual(
        patientQueueA.data.queue.map((item) => item.tokenNumber),
        ["A90", "A91"]
      );
      assert.equal(patientQueueA.data.currentlyServing, null);
      assert.equal("patientName" in patientQueueA.data.queue[0], false);
      const patientQueueB = await request("/api/appointments/live-queue/status", {
        token: tokens.patientB,
      });
      assert.equal(patientQueueB.data.yourPosition, 2);
      assert.equal(patientQueueB.data.aheadCount, 1);
      assert.equal(
        (await request("/api/appointments/doctor/today-schedule", {
          token: tokens.doctorB,
        })).data.appointments.some((appointment) => appointment.tokenNumber === "A90"),
        true
      );
      assert.equal(
        (await request("/api/appointments/doctor/today-schedule", {
          token: tokens.patientA,
        })).status,
        403
      );
      assert.equal(
        (await request("/api/appointments/live-queue/status", {
          token: tokens.doctorB,
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${liveQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.patientA,
          body: { status: "confirmed" },
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${liveQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorA,
          body: { status: "confirmed" },
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${liveQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "completed" },
        })).status,
        400
      );

      assert.equal((await connectSocket(null)).status, 401);
      assert.equal((await connectSocket(tokens.admin)).status, 401);
      assert.equal((await connectSocket(tokens.patientA, "https://untrusted.example")).status, 403);
      const doctorSocket = (await connectSocket(tokens.doctorB, "http://localhost:5173")).socket;
      const patientSocketA = (await connectSocket(tokens.patientA)).socket;
      const patientSocketB = (await connectSocket(tokens.patientB)).socket;
      const liveSockets = [doctorSocket, patientSocketA, patientSocketB];
      const deliveredEvents = new Map(liveSockets.map((socket) => [socket, []]));
      liveSockets.forEach((socket) => {
        socket.on("message", (raw) => {
          try {
            const message = JSON.parse(raw.toString());
            if (message.type === "liveQueue:update") deliveredEvents.get(socket).push(message);
          } catch {
            return;
          }
        });
      });
      const subscriptionAcks = liveSockets.map((socket) =>
        waitForSocketMessage(socket, "liveQueue:subscribed")
      );
      liveSockets.forEach((socket) =>
        socket.send(JSON.stringify({ type: "subscribeLiveQueue", userId: patientA._id, room: "admin" }))
      );
      await Promise.all(subscriptionAcks);

      const queueEventWaits = liveSockets.map((socket) =>
        waitForSocketMessage(socket, "liveQueue:update")
      );
      assert.equal(
        (await request(`/api/appointments/${liveQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "confirmed" },
        })).status,
        200
      );
      const queueAfterStart = await request("/api/appointments/live-queue/status", {
        token: tokens.patientA,
      });
      assert.equal(queueAfterStart.data.currentlyServing.tokenNumber, "A90");
      assert.equal("patientName" in queueAfterStart.data.currentlyServing, false);
      const queueEvents = await Promise.all(queueEventWaits);
      assert.equal(new Set(queueEvents.map((event) => event.eventId)).size, 1);
      assert.deepEqual(
        Object.keys(queueEvents[0]).sort(),
        ["eventId", "occurredAt", "type"].sort()
      );
      await new Promise((resolve) => setTimeout(resolve, 50));
      liveSockets.forEach((socket) => assert.equal(deliveredEvents.get(socket).length, 1));
      assert.equal(
        (await request(`/api/appointments/${liveQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "confirmed" },
        })).status,
        400
      );
      await new Promise((resolve) => setTimeout(resolve, 50));
      liveSockets.forEach((socket) => assert.equal(deliveredEvents.get(socket).length, 1));

      const patientOnlyAppointment = await Appointment.create({
        patient: patientA._id,
        doctor: doctorA._id,
        appointmentDate: appointmentDate,
        startTime: "9:00 AM",
        endTime: "9:30 AM",
        tokenNumber: "A92",
        status: "pending",
      });
      const patientOnlyEvent = waitForSocketMessage(patientSocketA, "liveQueue:update");
      assert.equal(
        (await request(`/api/appointments/${patientOnlyAppointment._id}/cancel`, {
          method: "PUT",
          token: tokens.patientA,
          body: { reason: "Queue room isolation test" },
        })).status,
        200
      );
      await patientOnlyEvent;
      await new Promise((resolve) => setTimeout(resolve, 50));
      assert.equal(deliveredEvents.get(patientSocketA).length, 2);
      assert.equal(deliveredEvents.get(patientSocketB).length, 1);
      assert.equal(deliveredEvents.get(doctorSocket).length, 1);

      const concurrentStarts = await Promise.all([
        request(`/api/appointments/${nextQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "confirmed" },
        }),
        request(`/api/appointments/${nextQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "confirmed" },
        }),
      ]);
      assert.equal(concurrentStarts.filter((result) => result.status === 200).length, 1);
      assert.ok(concurrentStarts.every((result) => [200, 400, 409].includes(result.status)));
      assert.equal((await Appointment.findById(nextQueueAppointment._id)).status, "confirmed");

      const concurrentCompletions = await Promise.all([
        request(`/api/appointments/${nextQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "completed" },
        }),
        request(`/api/appointments/${nextQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "completed" },
        }),
      ]);
      assert.equal(concurrentCompletions.filter((result) => result.status === 200).length, 1);
      assert.ok(concurrentCompletions.every((result) => [200, 400, 409].includes(result.status)));
      assert.equal((await Appointment.findById(nextQueueAppointment._id)).status, "completed");
      assert.equal(
        (await request("/api/appointments/live-queue/status", {
          token: tokens.patientB,
        })).data.live,
        false
      );
      const afterCompletionQueue = await request("/api/appointments/live-queue/status", {
        token: tokens.patientA,
      });
      assert.equal(afterCompletionQueue.data.yourPosition, 1);
      assert.deepEqual(
        afterCompletionQueue.data.queue.map((item) => item.tokenNumber),
        ["A90"]
      );

      const concurrentSkipOrComplete = await Promise.all([
        request(`/api/appointments/${liveQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "completed" },
        }),
        request(`/api/appointments/${liveQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "cancelled" },
        }),
      ]);
      assert.equal(concurrentSkipOrComplete.filter((result) => result.status === 200).length, 1);
      assert.ok(concurrentSkipOrComplete.every((result) => [200, 400, 409].includes(result.status)));
      const skippedOrCompleted = await Appointment.findById(liveQueueAppointment._id);
      assert.ok(["completed", "cancelled"].includes(skippedOrCompleted.status));
      assert.equal(skippedOrCompleted.slotReserved, skippedOrCompleted.status !== "cancelled");

      const noShowStart = new Date(Date.now() - 10 * 60 * 1000);
      const noShowEnd = new Date(Date.now() + 20 * 60 * 1000);
      const noShowDate = new Date(noShowStart);
      noShowDate.setHours(0, 0, 0, 0);
      const noShowAppointment = await Appointment.create({
        patient: patientA._id,
        doctor: doctorB._id,
        appointmentDate: noShowDate,
        startTime: formatTime(noShowStart),
        endTime: formatTime(noShowEnd),
        tokenNumber: "A93",
        status: "pending",
        slotReserved: true,
      });
      const noShowStartRace = await Promise.all([
        request(`/api/appointments/${noShowAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "confirmed" },
        }),
        request(`/api/appointments/${noShowAppointment._id}/no-show`, {
          method: "PATCH",
          token: tokens.doctorB,
        }),
      ]);
      assert.equal(noShowStartRace.filter((result) => result.status === 200).length, 1);
      assert.ok(noShowStartRace.every((result) => [200, 400, 409].includes(result.status)));
      const noShowStartWinner = await Appointment.findById(noShowAppointment._id);
      assert.ok(["confirmed", "no-show"].includes(noShowStartWinner.status));
      assert.equal(noShowStartWinner.slotReserved, true);

      const cancellationRaceAppointment = await createQueueAppointment({
        patient: patientA,
        tokenNumber: "A94",
        startsInMinutes: 90,
        slotReserved: true,
      });
      const cancellationStartRace = await Promise.all([
        request(`/api/appointments/${cancellationRaceAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "confirmed" },
        }),
        request(`/api/appointments/${cancellationRaceAppointment._id}/cancel`, {
          method: "PUT",
          token: tokens.patientA,
          body: { reason: "Concurrent start test" },
        }),
      ]);
      assert.deepEqual(
        cancellationStartRace.map((result) => result.status).sort(),
        [200, 409]
      );
      const cancellationStartWinner = await Appointment.findById(cancellationRaceAppointment._id);
      assert.ok(["confirmed", "cancelled"].includes(cancellationStartWinner.status));
      assert.equal(cancellationStartWinner.slotReserved, cancellationStartWinner.status !== "cancelled");

      const skippedQueueAppointment = await createQueueAppointment({
        patient: patientB,
        tokenNumber: "A95",
        startsInMinutes: 120,
        slotReserved: true,
      });
      assert.equal(
        (await request(`/api/appointments/${skippedQueueAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "cancelled" },
        })).status,
        200
      );
      assert.equal((await Appointment.findById(skippedQueueAppointment._id)).slotReserved, false);
      assert.equal(
        (await request("/api/appointments/live-queue/status", {
          token: tokens.patientB,
        })).data.live,
        false
      );

      const expiringToken = jwt.sign(
        { id: patientUserA._id, tokenVersion: patientUserA.tokenVersion ?? 0 },
        process.env.JWT_SECRET,
        { expiresIn: "3s" }
      );
      const expiringSocketResult = await connectSocket(expiringToken);
      assert.equal(expiringSocketResult.status, 101);
      const expiredSocketClose = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Expired WebSocket remained open")), 5000);
        expiringSocketResult.socket.once("close", (code) => {
          clearTimeout(timer);
          resolve(code);
        });
      });
      assert.equal(await expiredSocketClose, 1008);

      for (const socket of liveSockets) socket.close();

      const adminUsers = await request("/api/admin/users", { token: tokens.admin });
      assert.equal(adminUsers.status, 200);
      const listedPatient = adminUsers.data.users.find((user) => user.email === emails.patientA);
      assert.equal(listedPatient.refreshTokenHash, undefined);
      assert.equal(listedPatient.passwordResetToken, undefined);
      assert.equal(
        (await request(`/api/patient/${patientB._id}`, {
          method: "DELETE",
          token: tokens.patientA,
        })).status,
        403
      );
      assert.ok(await Patient.findById(patientB._id));

      assert.equal(
        (await request(`/api/appointments/${appointmentB._id}`, {
          token: tokens.patientA,
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${appointmentB._id}/cancel`, {
          method: "PUT",
          token: tokens.patientA,
          body: {},
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${appointmentB._id}/status`, {
          method: "PUT",
          token: tokens.doctorA,
          body: { status: "completed" },
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${appointmentB._id}/no-show`, {
          method: "PATCH",
          token: tokens.doctorA,
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${appointmentB._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorA,
          body: { diagnosis: "unauthorized" },
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${appointmentB._id}/consultation-notes`, {
          token: tokens.patientA,
        })).status,
        403
      );
      assert.equal((await Appointment.findById(appointmentB._id)).status, "pending");
      assert.equal(
        (await request(`/api/appointments/${appointmentA._id}`, { token: tokens.patientA })).status,
        200
      );
      assert.equal(
        (await request(`/api/appointments/${appointmentA._id}`, { token: tokens.doctorA })).status,
        200
      );
      assert.equal(
        (await request(`/api/appointments/${appointmentA._id}/consultation-notes`, {
          token: tokens.patientA,
        })).status,
        200
      );

      const consultationAppointment = await Appointment.create({
        patient: patientA._id,
        doctor: doctorB._id,
        appointmentDate,
        startTime: "3:00 PM",
        endTime: "3:30 PM",
        tokenNumber: "C1",
        status: "pending",
      });
      const consultationBody = {
        consultationNotes: "TEST_CONSULTATION_NOTES",
        diagnosis: "TEST_DIAGNOSIS",
        prescription: "TEST_PRESCRIPTION_NOTES",
        prescribedMedications: [{
          medicationName: "TEST_MEDICATION",
          dosage: "TEST_DOSAGE",
          frequency: "TEST_FREQUENCY",
          duration: "TEST_DURATION",
          instructions: "TEST_INSTRUCTIONS",
        }],
        followUpRequired: true,
        followUpNotes: "TEST_FOLLOW_UP",
      };

      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorA,
          body: consultationBody,
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.patientA,
          body: consultationBody,
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorB,
          body: {},
        })).status,
        400
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorB,
          body: {
            ...consultationBody,
            prescribedMedications: [{ medicationName: "TEST_MEDICATION" }],
          },
        })).status,
        400
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { ...consultationBody, patient: patientB._id },
        })).status,
        400
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorB,
          body: consultationBody,
        })).status,
        400
      );
      assert.equal((await Appointment.findById(consultationAppointment._id)).status, "pending");

      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/status`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { status: "confirmed" },
        })).status,
        200
      );
      const patientMedicalRecordBeforeConsultation = await Patient.findById(patientA._id)
        .select("medicalHistory allergies currentMedications")
        .lean();
      const consultationSave = await request(
        `/api/appointments/${consultationAppointment._id}/consultation-notes`,
        {
          method: "PUT",
          token: tokens.doctorB,
          body: consultationBody,
        }
      );
      assert.equal(consultationSave.status, 200);
      assert.equal(consultationSave.data.appointment.status, "completed");
      assert.equal(
        consultationSave.data.appointment.consultationNotes,
        consultationBody.consultationNotes
      );
      assert.equal(consultationSave.data.appointment.diagnosis, consultationBody.diagnosis);
      assert.equal(
        consultationSave.data.appointment.prescribedMedications[0].medicationName,
        "TEST_MEDICATION"
      );
      const patientMedicalRecordAfterConsultation = await Patient.findById(patientA._id)
        .select("medicalHistory allergies currentMedications")
        .lean();
      assert.equal(
        patientMedicalRecordAfterConsultation.medicalHistory,
        patientMedicalRecordBeforeConsultation.medicalHistory
      );
      assert.equal(
        patientMedicalRecordAfterConsultation.allergies,
        patientMedicalRecordBeforeConsultation.allergies
      );
      assert.equal(
        patientMedicalRecordAfterConsultation.currentMedications,
        patientMedicalRecordBeforeConsultation.currentMedications
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorB,
          body: consultationBody,
        })).status,
        409
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          token: tokens.patientA,
        })).data.consultationNotes.prescribedMedications[0].frequency,
        "TEST_FREQUENCY"
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          token: tokens.patientB,
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          token: tokens.doctorA,
        })).status,
        403
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          token: tokens.doctorB,
        })).status,
        200
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/consultation-notes`, {
          token: tokens.admin,
        })).status,
        200
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}`, {
          token: tokens.patientA,
        })).data.appointment.prescription,
        "TEST_PRESCRIPTION_NOTES"
      );

      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/review`, {
          method: "POST",
          token: tokens.patientA,
          body: { rating: 4.5, review: "Fractional rating is invalid" },
        })).status,
        400
      );
      const simultaneousReviews = await Promise.all([
        request(`/api/appointments/${consultationAppointment._id}/review`, {
          method: "POST",
          token: tokens.patientA,
          body: { rating: 4, review: "TEST_REVIEW_A" },
        }),
        request(`/api/appointments/${consultationAppointment._id}/review`, {
          method: "POST",
          token: tokens.patientA,
          body: { rating: 5, review: "TEST_REVIEW_B" },
        }),
      ]);
      assert.deepEqual(
        simultaneousReviews.map((result) => result.status).sort(),
        [200, 409]
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/review`, {
          method: "POST",
          token: tokens.patientA,
          body: { rating: 3, review: "Duplicate review" },
        })).status,
        409
      );
      assert.equal(
        (await request(`/api/appointments/${consultationAppointment._id}/review`, {
          method: "POST",
          token: tokens.patientB,
          body: { rating: 3, review: "Wrong patient" },
        })).status,
        403
      );
      const pendingReviewAppointment = await Appointment.create({
        patient: patientA._id,
        doctor: doctorB._id,
        appointmentDate,
        startTime: "5:00 PM",
        endTime: "5:30 PM",
        tokenNumber: "REVIEW_PENDING",
        status: "pending",
      });
      assert.equal(
        (await request(`/api/appointments/${pendingReviewAppointment._id}/review`, {
          method: "POST",
          token: tokens.patientA,
          body: { rating: 5, review: "Not completed" },
        })).status,
        400
      );

      const patientAppointmentHistory = await request("/api/appointments/my-appointments", {
        token: tokens.patientA,
      });
      assert.equal(
        patientAppointmentHistory.data.appointments.find(
          (item) => String(item._id) === String(consultationAppointment._id)
        ).prescribedMedications[0].duration,
        "TEST_DURATION"
      );
      assert.equal(
        ["TEST_REVIEW_A", "TEST_REVIEW_B"].includes(
          patientAppointmentHistory.data.appointments.find(
            (item) => String(item._id) === String(consultationAppointment._id)
          ).review
        ),
        true
      );

      const concurrentConsultation = await Appointment.create({
        patient: patientB._id,
        doctor: doctorB._id,
        appointmentDate,
        startTime: "3:30 PM",
        endTime: "4:00 PM",
        tokenNumber: "C2",
        status: "confirmed",
      });
      const consultationRaces = await Promise.all([
        request(`/api/appointments/${concurrentConsultation._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { ...consultationBody, diagnosis: "TEST_RACE_A" },
        }),
        request(`/api/appointments/${concurrentConsultation._id}/consultation-notes`, {
          method: "PUT",
          token: tokens.doctorB,
          body: { ...consultationBody, diagnosis: "TEST_RACE_B" },
        }),
      ]);
      assert.equal(consultationRaces.filter((result) => result.status === 200).length, 1);
      assert.equal(consultationRaces.filter((result) => result.status === 409).length, 1);
      const persistedConcurrentConsultation = await Appointment.findById(concurrentConsultation._id);
      assert.equal(persistedConcurrentConsultation.status, "completed");
      assert.ok(["TEST_RACE_A", "TEST_RACE_B"].includes(persistedConcurrentConsultation.diagnosis));

      for (const [index, status] of ["cancelled", "no-show"].entries()) {
        const terminalConsultation = await Appointment.create({
          patient: patientA._id,
          doctor: doctorB._id,
          appointmentDate,
          startTime: index === 0 ? "4:00 PM" : "4:30 PM",
          endTime: index === 0 ? "4:30 PM" : "5:00 PM",
          tokenNumber: `C${index + 3}`,
          status,
        });
        assert.equal(
          (await request(`/api/appointments/${terminalConsultation._id}/consultation-notes`, {
            method: "PUT",
            token: tokens.doctorB,
            body: consultationBody,
          })).status,
          409
        );
      }

      assert.equal(
        (await request(`/api/doctor/${doctorA._id}`, {
          method: "PUT",
          token: tokens.doctorA,
          body: { verificationStatus: "approved", status: "active", isAvailable: true },
        })).status,
        200
      );
      const unchangedDoctor = await Doctor.findById(doctorA._id);
      assert.equal(unchangedDoctor.verificationStatus, "pending");
      assert.equal(unchangedDoctor.status, "inactive");
      assert.equal(unchangedDoctor.isAvailable, false);

      assert.equal((await request("/api/upload/image", {
        method: "POST",
        body: {},
      })).status, 401);

      const login = async (email) =>
        request("/api/auth/login", {
          method: "POST",
          body: { email, password },
        });
      const firstLogin = await login(emails.patientA);
      assert.equal(firstLogin.status, 200);
        assert.equal(firstLogin.data.accessToken, undefined);
        assert.equal(firstLogin.data.refreshToken, undefined);
        assert.ok(firstLogin.cookies.accessToken);
        assert.ok(firstLogin.cookies.refreshToken);
        assert.match(firstLogin.setCookie, /accessToken=.*HttpOnly/i);
        assert.match(firstLogin.setCookie, /refreshToken=.*HttpOnly/i);
      assert.equal(
          (await request("/api/patient/me", {
            cookies: { accessToken: firstLogin.cookies.refreshToken },
          })).status,
        401
      );
        const refresh = async (refreshToken) =>
        request("/api/auth/refresh-token", {
          method: "POST",
            cookies: { refreshToken },
        });
        const rotated = await refresh(firstLogin.cookies.refreshToken);
      assert.equal(rotated.status, 200);
        assert.equal(rotated.data.accessToken, undefined);
        assert.equal(rotated.data.refreshToken, undefined);
        assert.notEqual(rotated.cookies.refreshToken, firstLogin.cookies.refreshToken);
      assert.equal(
        (await request("/api/auth/logout", {
          method: "POST",
            cookies: { refreshToken: rotated.cookies.refreshToken },
        })).status,
        200
      );
        assert.equal((await request("/api/patient/me", {
          cookies: { accessToken: rotated.cookies.accessToken },
        })).status, 401);
        assert.equal((await refresh(rotated.cookies.refreshToken)).status, 401);

      const reuseLogin = await login(emails.patientB);
      assert.equal(reuseLogin.status, 200);
      const concurrentRefreshes = await Promise.all([
          refresh(reuseLogin.cookies.refreshToken),
          refresh(reuseLogin.cookies.refreshToken),
      ]);
      assert.deepEqual(
        concurrentRefreshes.map((result) => result.status).sort(),
        [200, 409]
      );
      const reuseRotation = concurrentRefreshes.find((result) => result.status === 200);
      assert.notEqual(reuseRotation.cookies.refreshToken, reuseLogin.cookies.refreshToken);
      const concurrentUser = await User.findById(patientUserB._id);
      assert.equal(concurrentUser.lockUntil, null);
      assert.ok(concurrentUser.refreshTokenHash);
      await User.updateOne(
        { _id: patientUserB._id },
        { $set: { refreshTokenRotatedAt: new Date(Date.now() - 10000) } }
      );
      assert.equal((await refresh(reuseLogin.cookies.refreshToken)).status, 401);
      const lockedUser = await User.findById(patientUserB._id);
      assert.ok(lockedUser.lockUntil > new Date());
      assert.equal(lockedUser.refreshTokenHash, null);

      const createOtpRecord = async (email, role, otp, expiresAt = new Date(Date.now() + 600000)) =>
        OtpRegistration.create({
          email,
          otpHash: hashOtp(otp),
          name: "OTP User",
          passwordHash,
          role,
          expiresAt,
        });

      const registrationOtp = generateNumericOtp();
      await createOtpRecord(emails.otpPatient, "patient", registrationOtp);
      const verifiedRegistration = await request("/api/auth/verify-otp", {
        method: "POST",
        body: { email: emails.otpPatient, otp: registrationOtp },
      });
      assert.equal(verifiedRegistration.status, 201);
      assert.equal(verifiedRegistration.data.accessToken, undefined);
      assert.equal(verifiedRegistration.data.refreshToken, undefined);
      assert.ok(verifiedRegistration.cookies.accessToken);
      assert.equal(await OtpRegistration.findOne({ email: emails.otpPatient }), null);
      assert.notEqual(
        (await request("/api/auth/verify-otp", {
          method: "POST",
          body: { email: emails.otpPatient, otp: registrationOtp },
        })).status,
        200
      );

      await createOtpRecord(emails.otpAttempts, "patient", "123456");
      for (let attempt = 0; attempt < 5; attempt += 1) {
        assert.equal(
          (await request("/api/auth/verify-otp", {
            method: "POST",
            body: { email: emails.otpAttempts, otp: "654321" },
          })).status,
          400
        );
      }
      assert.equal(await OtpRegistration.findOne({ email: emails.otpAttempts }), null);

      await createOtpRecord(emails.otpExpired, "patient", "123456", new Date(Date.now() - 1000));
      assert.equal(
        (await request("/api/auth/verify-otp", {
          method: "POST",
          body: { email: emails.otpExpired, otp: "123456" },
        })).status,
        400
      );
      assert.equal(await OtpRegistration.findOne({ email: emails.otpExpired }), null);

      await createOtpRecord(emails.otpDoctor, "doctor", "234567");
      const verifiedDoctor = await request("/api/auth/verify-otp", {
        method: "POST",
        body: { email: emails.otpDoctor, otp: "234567" },
      });
      assert.equal(verifiedDoctor.status, 201);
      const verifiedDoctorUser = await User.findOne({ email: emails.otpDoctor });
      const verifiedDoctorProfile = await Doctor.findOne({ user: verifiedDoctorUser._id });
      assert.equal(verifiedDoctorProfile.verificationStatus, "pending");
      assert.equal(verifiedDoctorProfile.status, "inactive");

      await createOtpRecord(emails.otpAdminDoctor, "doctor", "345678");
      assert.equal(
        (await request("/api/admin/verify-doctor-otp", {
          method: "POST",
          token: tokens.doctorA,
          body: { email: emails.otpAdminDoctor, otp: "345678" },
        })).status,
        403
      );
      assert.equal(
        (await request("/api/admin/verify-doctor-otp", {
          method: "POST",
          token: tokens.admin,
          body: { email: emails.otpAdminDoctor, otp: "345678" },
        })).status,
        201
      );

      assert.equal(
        (await request("/api/admin/doctors", {
          token: generateAccessToken(
            patientUserA._id,
            (await User.findById(patientUserA._id)).tokenVersion
          ),
        })).status,
        403
      );
      assert.equal(
        (await request("/api/admin/analytics", {
          token: generateAccessToken(
            doctorUserA._id,
            (await User.findById(doctorUserA._id)).tokenVersion
          ),
        })).status,
        403
      );
      assert.equal(
        (await request("/api/admin/doctors?page=0", { token: tokens.admin })).status,
        400
      );
      assert.equal(
        (await request("/api/admin/doctors?limit=101", { token: tokens.admin })).status,
        400
      );
      const escapedDoctorSearch = await request("/api/admin/doctors?search=%5B", {
        token: tokens.admin,
      });
      assert.equal(escapedDoctorSearch.status, 200);
      assert.equal(escapedDoctorSearch.data.total, 0);
      const doctorPage = await request("/api/admin/doctors?page=1&limit=2", {
        token: tokens.admin,
      });
      assert.equal(doctorPage.status, 200);
      assert.equal(doctorPage.data.page, 1);
      assert.equal(doctorPage.data.limit, 2);
      assert.ok(doctorPage.data.doctors.length <= 2);
      const escapedUserSearch = await request("/api/admin/users?search=%5B", {
        token: tokens.admin,
      });
      assert.equal(escapedUserSearch.status, 200);
      assert.equal(escapedUserSearch.data.totalUsers, 0);
      assert.equal(
        (await request("/api/admin/users?page=1&limit=1", { token: tokens.admin }))
          .data.users.length,
        1
      );
      assert.equal(
        (await request("/api/admin/users", {
          token: generateAccessToken(
            patientUserA._id,
            (await User.findById(patientUserA._id)).tokenVersion
          ),
        })).status,
        403
      );

      const failedInvitation = await withEmailFailure(() =>
        request("/api/admin/register-doctor", {
          method: "POST",
          token: tokens.admin,
          body: {
            name: "Delivery Failure Doctor",
            email: emails.otpAdminDeliveryFailure,
            password: "StrongPass1!",
          },
        })
      );
      assert.equal(failedInvitation.status, 200);
      assert.equal(failedInvitation.data.notificationStatus, "failed");
      assert.match(failedInvitation.data.message, /could not be delivered/i);
      const persistedInvitation = await OtpRegistration.findOne({
        email: emails.otpAdminDeliveryFailure,
      });
      assert.ok(persistedInvitation?.otpHash);
      assert.equal(persistedInvitation?.otp, undefined);
      const invitationAudit = await AdminAuditLog.findOne({
        actor: adminUser._id,
        action: "doctor.invitation_created",
        targetId: persistedInvitation._id,
      });
      assert.equal(invitationAudit?.outcome, "partial");
      assert.equal(invitationAudit?.targetType, "doctor_invitation");
      assert.equal(invitationAudit?.email, undefined);

      const managedDoctorUser = await User.create({
        name: "Managed Doctor",
        email: emails.managedDoctor,
        password: passwordHash,
        role: "doctor",
      });
      const managedDoctor = await Doctor.create({
        user: managedDoctorUser._id,
        status: "inactive",
        isAvailable: false,
        verificationStatus: "pending",
      });
      assert.equal(
        (await request(`/api/doctor/${managedDoctor._id}/status`, {
          method: "PATCH",
          token: tokens.admin,
          body: { status: "active" },
        })).status,
        409
      );
      assert.equal(
        (await request(`/api/doctor/${managedDoctor._id}/status`, {
          method: "PATCH",
          token: tokens.admin,
          body: { status: "active", verificationStatus: "approved" },
        })).status,
        400
      );
      assert.equal(
        (await request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "reactivate" },
        })).status,
        409
      );
      assert.equal(
        (await request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "approve", status: "active" },
        })).status,
        400
      );
      const approvalRace = await Promise.all([
        request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "approve" },
        }),
        request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "approve" },
        }),
      ]);
      assert.deepEqual(
        approvalRace.map((result) => result.status).sort(),
        [200, 409]
      );
      assert.equal(
        (await request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "approve" },
        })).status,
        409
      );
      assert.equal(
        await AdminAuditLog.countDocuments({
          actor: adminUser._id,
          action: "doctor.approve",
          targetId: managedDoctor._id,
          outcome: "failure",
        }),
        2
      );
      assert.equal(
        (await request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "suspend" },
        })).status,
        200
      );
      assert.equal(
        await AdminAuditLog.countDocuments({
          actor: adminUser._id,
          action: "doctor.approve",
          targetId: managedDoctor._id,
          outcome: "success",
        }),
        1
      );
      assert.equal(
        (await request("/api/admin/audit-logs", { token: tokens.admin })).status,
        404
      );
      assert.equal(
        (await request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "reactivate" },
        })).status,
        200
      );
      assert.equal(
        (await request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "deactivate" },
        })).status,
        200
      );
      assert.equal(
        (await request(`/api/admin/doctors/${managedDoctor._id}/approval`, {
          method: "PATCH",
          token: tokens.admin,
          body: { action: "reactivate" },
        })).status,
        200
      );

      const profileDoctorUser = await User.create({
        name: "Profile Doctor",
        email: emails.profileDoctor,
        password: passwordHash,
        role: "doctor",
      });
      const createdProfile = await request("/api/doctor", {
        method: "POST",
        token: tokens.admin,
        body: {
          userId: profileDoctorUser._id,
          specialization: "Testing",
          department: "QA",
          experience: 0,
          mobileNo: "5551234569",
          hospital: "Test Clinic",
          consultationFee: 0,
        },
      });
      assert.equal(createdProfile.status, 201);
      assert.equal(createdProfile.data.doctor.verificationStatus, "pending");
      assert.equal(createdProfile.data.doctor.status, "inactive");
      assert.equal(createdProfile.data.doctor.isAvailable, false);

      assert.equal(
        (await request(`/api/admin/users/${patientUserA._id}`, {
          method: "DELETE",
          token: tokens.admin,
        })).status,
        409
      );
      const protectedPatientUser = await User.create({
        name: "Protected Patient",
        email: emails.protectedPatient,
        password: passwordHash,
        role: "patient",
      });
      const protectedPatient = await Patient.create({
        user: protectedPatientUser._id,
        mobileNo: "5551234570",
        medicalHistory: "TEST_MEDICAL_HISTORY",
      });
      assert.equal(
        (await request(`/api/admin/users/${protectedPatientUser._id}`, {
          method: "DELETE",
          token: tokens.admin,
        })).status,
        409
      );
      assert.ok(await Patient.findById(protectedPatient._id));
      assert.ok(await User.findById(protectedPatientUser._id));
      assert.equal(
        (await request(`/api/admin/users/${doctorUserA._id}`, {
          method: "DELETE",
          token: tokens.admin,
        })).status,
        409
      );
      assert.equal(
        (await request(`/api/doctor/${doctorA._id}`, {
          method: "DELETE",
          token: tokens.admin,
        })).status,
        409
      );
      assert.equal(
        (await request(`/api/admin/users/${adminUser._id}`, {
          method: "DELETE",
          token: tokens.admin,
        })).status,
        403
      );

      const removableDoctorUser = await User.create({
        name: "Removable Doctor",
        email: emails.removableDoctor,
        password: passwordHash,
        role: "doctor",
      });
      const removableDoctor = await Doctor.create({
        user: removableDoctorUser._id,
        status: "inactive",
        isAvailable: false,
        verificationStatus: "pending",
      });
      await Schedule.create({
        doctor: removableDoctor._id,
        dayOfWeek: 1,
        startTime: "9:00 AM",
        endTime: "5:00 PM",
      });
      assert.equal(
        (await request(`/api/admin/users/${removableDoctorUser._id}`, {
          method: "DELETE",
          token: tokens.admin,
        })).status,
        200
      );
      assert.equal(await User.findById(removableDoctorUser._id), null);
      assert.equal(await Doctor.findById(removableDoctor._id), null);
      assert.equal(await Schedule.exists({ doctor: removableDoctor._id }), null);
      assert.equal(
        await AdminAuditLog.countDocuments({
          actor: adminUser._id,
          action: "user.deleted",
          targetId: removableDoctorUser._id,
        }),
        1
      );

      const directDeleteUser = await User.create({
        name: "Direct Delete Doctor",
        email: emails.directDeleteDoctor,
        password: passwordHash,
        role: "doctor",
      });
      const directDeleteProfile = await Doctor.create({
        user: directDeleteUser._id,
        status: "inactive",
        isAvailable: false,
        verificationStatus: "pending",
      });
      assert.equal(
        (await request(`/api/doctor/${directDeleteProfile._id}`, {
          method: "DELETE",
          token: tokens.admin,
        })).status,
        200
      );
      assert.equal(await User.findById(directDeleteUser._id), null);
      assert.equal(await Doctor.findById(directDeleteProfile._id), null);

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      await Appointment.create([
        {
          patient: patientA._id,
          doctor: doctorB._id,
          appointmentDate: today,
          startTime: "9:00 AM",
          endTime: "9:30 AM",
          status: "completed",
        },
        {
          patient: patientA._id,
          doctor: doctorB._id,
          appointmentDate: today,
          startTime: "10:00 AM",
          endTime: "10:45 AM",
          status: "completed",
        },
        {
          patient: patientA._id,
          doctor: doctorB._id,
          appointmentDate: today,
          startTime: "11:00 AM",
          endTime: "11:30 AM",
          status: "cancelled",
        },
      ]);

      const dashboardStats = await request("/api/admin/dashboard/stats", {
        token: tokens.admin,
      });
      assert.equal(dashboardStats.status, 200, JSON.stringify(dashboardStats.data));
      assert.equal(dashboardStats.data.stats.totalDoctors, await Doctor.countDocuments());
      assert.equal(dashboardStats.data.stats.totalPatients, await Patient.countDocuments());
      assert.equal(
        dashboardStats.data.stats.appointmentsToday,
        await Appointment.countDocuments({ appointmentDate: { $gte: today, $lt: new Date(today.getTime() + 86400000) } })
      );
      const completedToday = await Appointment.find({
        appointmentDate: { $gte: today, $lt: new Date(today.getTime() + 86400000) },
        status: "completed",
      }).select("startTime endTime");
      const timeToMinutes = (value) => {
        const match = value.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
        let hours = Number(match[1]) % 12;
        if (match[3] === "PM") hours += 12;
        return hours * 60 + Number(match[2]);
      };
      const expectedTodayDuration = Math.round(
        completedToday.reduce((sum, item) =>
          sum + timeToMinutes(item.endTime) - timeToMinutes(item.startTime), 0
        ) / completedToday.length
      );
      assert.equal(
        dashboardStats.data.stats.avgAppointmentDurationMinutes,
        expectedTodayDuration
      );

      const analyticsResponse = await request("/api/admin/analytics", {
        token: tokens.admin,
      });
      assert.equal(analyticsResponse.status, 200);
      assert.equal(
        analyticsResponse.data.analytics.stats.totalAppointments,
        await Appointment.countDocuments()
      );
      assert.ok(
        Number.isInteger(analyticsResponse.data.analytics.stats.avgAppointmentDurationMinutes) &&
        analyticsResponse.data.analytics.stats.avgAppointmentDurationMinutes >= 0
      );
      for (const [status, key] of [
        ["pending", "pendingAppointments"],
        ["confirmed", "confirmedAppointments"],
        ["completed", "completedAppointments"],
        ["cancelled", "cancelledAppointments"],
        ["no-show", "noShowAppointments"],
      ]) {
        assert.equal(
          analyticsResponse.data.analytics.stats[key],
          await Appointment.countDocuments({ status })
        );
      }
      assert.equal(analyticsResponse.data.analytics.weeklyAppointments.length, 7);
      assert.deepEqual(
        analyticsResponse.data.analytics.weeklyAppointments.map((item) => item.date),
        Array.from({ length: 7 }, (_, index) => {
          const date = new Date(today);
          date.setDate(date.getDate() - 6 + index);
          return formatDateString(date);
        })
      );
      assert.ok(analyticsResponse.data.analytics.doctorPerformance.every(
        (item) => Number.isInteger(item.appointments)
      ));
      const platformReport = await request("/api/admin/reports/platform", {
        token: tokens.admin,
      });
      assert.equal(platformReport.status, 200);
      assert.equal(
        platformReport.data.report.appointments.noShow,
        await Appointment.countDocuments({ status: "no-show" })
      );
      assert.equal(
        platformReport.data.report.doctors.rejected,
        await Doctor.countDocuments({ verificationStatus: "rejected" })
      );

      const resetLogin = await login(emails.patientA);
      assert.equal(resetLogin.status, 200);
      const resetOtp = "456789";
      await createOtpRecord(emails.patientA, "patient", resetOtp);
      assert.equal(
        (await request("/api/auth/forgot-password-otp/verify", {
          method: "POST",
          body: {
            email: emails.patientA,
            otp: resetOtp,
            newPassword: "ResetPass2!",
          },
        })).status,
        200
      );
      const resetUser = await User.findById(patientUserA._id);
      assert.equal(resetUser.refreshTokenHash, null);
      assert.equal(resetUser.refreshTokenExpiresAt, null);
      assert.equal((await refresh(resetLogin.cookies.refreshToken)).status, 401);
      assert.equal(
        (await request("/api/patient/me", {
          cookies: { accessToken: resetLogin.cookies.accessToken },
        })).status,
        401
      );

      const socketLogoutLogin = await login(emails.doctorB);
      assert.equal(socketLogoutLogin.status, 200);
      const logoutSocket = (await connectSocket(socketLogoutLogin.cookies.accessToken)).socket;
      const logoutSubscription = waitForSocketMessage(logoutSocket, "liveQueue:subscribed");
      logoutSocket.send(JSON.stringify({ type: "subscribeLiveQueue" }));
      await logoutSubscription;
      assert.equal(
        (await request("/api/auth/logout", {
          method: "POST",
          cookies: { refreshToken: socketLogoutLogin.cookies.refreshToken },
        })).status,
        200
      );
      const logoutClose = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Logged-out WebSocket remained open")), 3000);
        logoutSocket.once("close", (code) => {
          clearTimeout(timer);
          resolve(code);
        });
      });
      logoutSocket.send(JSON.stringify({ type: "subscribeLiveQueue" }));
      assert.equal(await logoutClose, 1008);
    } finally {
      await Promise.all(socketClients.map((socket) => new Promise((resolve) => {
        if (socket.readyState === WebSocket.CLOSED) {
          resolve();
          return;
        }
        const timer = setTimeout(() => {
          socket.terminate();
          resolve();
        }, 1000);
        socket.once("close", () => {
          clearTimeout(timer);
          resolve();
        });
        if (socket.readyState === WebSocket.CONNECTING) socket.terminate();
        else socket.close();
      })));
      if (wss) await new Promise((resolve) => wss.close(resolve));
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }

      const users = await User.find({ email: { $in: allEmails } }).select("_id");
      const userIds = users.map((user) => user._id);
      const [patients, doctors] = await Promise.all([
        Patient.find({ user: { $in: userIds } }).select("_id"),
        Doctor.find({ user: { $in: userIds } }).select("_id"),
      ]);
      await Promise.all([
        Appointment.deleteMany({
          $or: [
            { patient: { $in: patients.map((patient) => patient._id) } },
            { doctor: { $in: doctors.map((doctor) => doctor._id) } },
          ],
        }),
        Schedule.deleteMany({ doctor: { $in: doctors.map((doctor) => doctor._id) } }),
        Patient.deleteMany({ user: { $in: userIds } }),
        Doctor.deleteMany({ user: { $in: userIds } }),
        OtpRegistration.deleteMany({ email: { $in: allEmails } }),
        AdminAuditLog.deleteMany({ actor: { $in: userIds } }),
        User.deleteMany({ _id: { $in: userIds } }),
      ]);
      await mongoose.disconnect();
    }
  }
);

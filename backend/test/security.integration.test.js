import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";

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

    const mongoose = (await import("mongoose")).default;
    const { default: app } = await import("../src/app.js");
    const { default: User } = await import("../src/models/user.model.js");
    const { default: Patient } = await import("../src/models/patient.model.js");
    const { default: Doctor } = await import("../src/models/docter.model.js");
    const { default: Appointment } = await import("../src/models/appointment.model.js");
    const { default: OtpRegistration } = await import("../src/models/otp.model.js");
    const { generateAccessToken } = await import("../src/utils/generateToken.js");
    const { generateNumericOtp, hashOtp } = await import("../src/utils/otp.js");
    const { hashPassword } = await import("../src/utils/password.js");

    await mongoose.connect(testMongoUri);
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
    };
    const allEmails = Object.values(emails);

    let server;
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
        admin: generateAccessToken(adminUser._id),
      };

      server = app.listen(0, "127.0.0.1");
      await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
      });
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
    } finally {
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
        Patient.deleteMany({ user: { $in: userIds } }),
        Doctor.deleteMany({ user: { $in: userIds } }),
        OtpRegistration.deleteMany({ email: { $in: allEmails } }),
        User.deleteMany({ _id: { $in: userIds } }),
      ]);
      await mongoose.disconnect();
    }
  }
);

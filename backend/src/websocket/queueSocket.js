import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";
import { WebSocket, WebSocketServer } from "ws";
import Appointment from "../models/appointment.model.js";
import Doctor from "../models/docter.model.js";
import Patient from "../models/patient.model.js";
import User from "../models/user.model.js";

const ACCESS_COOKIE = "accessToken=";
const ACTIVE_STATUSES = ["pending", "confirmed"];

const getAccessTokenFromCookie = (cookieHeader = "") => {
  const tokenCookie = cookieHeader
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(ACCESS_COOKIE));

  if (!tokenCookie) return null;

  try {
    return decodeURIComponent(tokenCookie.slice(ACCESS_COOKIE.length));
  } catch {
    return null;
  }
};

const getAllowedOrigins = () => {
  const configuredOrigins = process.env.FRONTEND_URL ||
    (process.env.NODE_ENV === "development" ? "http://localhost:5173" : "");
  return configuredOrigins.split(",").map((origin) => origin.trim()).filter(Boolean);
};

const getRoom = (roomName) => {
  if (!rooms.has(roomName)) rooms.set(roomName, new Set());
  return rooms.get(roomName);
};

const joinRoom = (ws, roomName) => {
  getRoom(roomName).add(ws);
  ws.rooms.add(roomName);
};

const leaveRoom = (ws, roomName) => {
  const room = rooms.get(roomName);
  if (!room) return;
  room.delete(ws);
  if (room.size === 0) rooms.delete(roomName);
  ws.rooms.delete(roomName);
};

const sendJson = (ws, message) => {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
};

const rooms = new Map();

const authenticateRequest = async (request) => {
  const token = getAccessTokenFromCookie(request.headers.cookie);
  if (!token) return null;

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }

  if (!decoded?.id || decoded.type === "refresh") return null;

  const user = await User.findById(decoded.id).select("_id role tokenVersion");
  if (
    !user ||
    !["patient", "doctor"].includes(user.role) ||
    (decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)
  ) {
    return null;
  }

  return { user, expiresAt: decoded.exp ? decoded.exp * 1000 : null };
};

const subscribeToLiveQueue = async (ws) => {
  if (ws.user.role === "doctor") {
    const doctor = await Doctor.findOne({ user: ws.user._id }).select("_id");
    if (!doctor) {
      sendJson(ws, { type: "liveQueue:error", message: "Doctor profile not found" });
      return;
    }
    joinRoom(ws, `doctor:${doctor._id}`);
  } else {
    const patient = await Patient.findOne({ user: ws.user._id }).select("_id");
    if (!patient) {
      sendJson(ws, { type: "liveQueue:error", message: "Patient profile not found" });
      return;
    }

    joinRoom(ws, `patient:${patient._id}`);

    for (const roomName of [...ws.rooms]) {
      if (roomName.startsWith("doctor:")) leaveRoom(ws, roomName);
    }

    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const doctorIds = await Appointment.distinct("doctor", {
      patient: patient._id,
      appointmentDate: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ACTIVE_STATUSES },
    });

    doctorIds.forEach((doctorId) => joinRoom(ws, `doctor:${doctorId}`));
  }

  sendJson(ws, { type: "liveQueue:subscribed" });
};

const rejectUpgrade = (socket, statusCode, statusText) => {
  socket.write(`HTTP/1.1 ${statusCode} ${statusText}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
};

export const attachQueueWebSocket = (server) => {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const allowedOrigins = getAllowedOrigins();

  const handleUpgrade = async (request, socket, head) => {
    let pathname;
    try {
      pathname = new URL(request.url, "http://localhost").pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname !== "/ws") {
      socket.destroy();
      return;
    }

    const origin = request.headers.origin;
    if (origin && allowedOrigins.length && !allowedOrigins.includes(origin)) {
      rejectUpgrade(socket, 403, "Forbidden");
      return;
    }

    let authentication;
    try {
      authentication = await authenticateRequest(request);
    } catch {
      rejectUpgrade(socket, 503, "Service Unavailable");
      return;
    }

    if (!authentication) {
      rejectUpgrade(socket, 401, "Unauthorized");
      return;
    }
    if (socket.destroyed) return;

    wss.handleUpgrade(request, socket, head, (ws) => {
      ws.user = authentication.user;
      ws.rooms = new Set();
      wss.emit("connection", ws, request, authentication.expiresAt);
    });
  };

  server.on("upgrade", handleUpgrade);

  wss.on("connection", (ws, request, expiresAt) => {
    let authCheck;
    if (expiresAt) {
      authCheck = setTimeout(() => ws.close(1008, "Authentication expired"), Math.max(0, expiresAt - Date.now()));
      authCheck.unref?.();
    }

    const sessionCheck = setInterval(async () => {
      try {
        const user = await User.findById(ws.user._id).select("tokenVersion");
        if (!user || (user.tokenVersion ?? 0) !== (ws.user.tokenVersion ?? 0)) {
          ws.close(1008, "Session expired");
        }
      } catch {
        ws.close(1011, "Session check unavailable");
      }
    }, 30000);
    sessionCheck.unref?.();

    ws.on("message", async (raw) => {
      let message;
      try {
        message = JSON.parse(String(raw));
      } catch {
        return;
      }

      if (message?.type !== "subscribeLiveQueue") return;
      if (ws.subscriptionInFlight) return;
      ws.subscriptionInFlight = true;

      try {
        let user;
        try {
          user = await User.findById(ws.user._id).select("tokenVersion");
        } catch {
          ws.close(1011, "Session check unavailable");
          return;
        }
        if (!user || (user.tokenVersion ?? 0) !== (ws.user.tokenVersion ?? 0)) {
          ws.close(1008, "Session expired");
          return;
        }
        try {
          await subscribeToLiveQueue(ws);
        } catch {
          sendJson(ws, { type: "liveQueue:error", message: "Queue subscription unavailable" });
        }
      } finally {
        ws.subscriptionInFlight = false;
      }
    });

    ws.on("close", () => {
      clearTimeout(authCheck);
      clearInterval(sessionCheck);
      for (const roomName of [...ws.rooms]) leaveRoom(ws, roomName);
    });

    ws.on("error", () => {
      clearTimeout(authCheck);
      clearInterval(sessionCheck);
      for (const roomName of [...ws.rooms]) leaveRoom(ws, roomName);
    });
  });

  return wss;
};

export const publishQueueUpdate = ({ doctorId, patientId }) => {
  const targets = new Set();
  if (doctorId) {
    for (const ws of rooms.get(`doctor:${doctorId}`) || []) targets.add(ws);
  }
  if (patientId) {
    for (const ws of rooms.get(`patient:${patientId}`) || []) targets.add(ws);
  }

  const event = {
    type: "liveQueue:update",
    eventId: randomUUID(),
    occurredAt: new Date().toISOString(),
  };

  for (const ws of targets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event), (error) => {
        if (error) console.error("Queue WebSocket delivery failed", error.name || "UnknownError");
      });
    }
  }
};

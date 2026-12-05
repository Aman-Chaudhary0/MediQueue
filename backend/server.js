import dns from "dns";
dns.setDefaultResultOrder("ipv4first");
console.log("DNS Order:", dns.getDefaultResultOrder());

import dotenv from "dotenv";
dotenv.config();

import http from "http";
import jwt from "jsonwebtoken";
import { WebSocketServer } from "ws";

const { validateEnvironment } = await import("./src/config/environment.js");
validateEnvironment();
const { default: connectDB } = await import("./src/db/db.js");
const { default: app } = await import("./src/app.js");
const { default: User } = await import("./src/models/user.model.js");

try {
  await connectDB();
} catch (error) {
  console.error("Database connection failed; server not started.", error?.name || "UnknownError");
  process.exit(1);
}

const server = http.createServer(app);

const wss = new WebSocketServer({ server, path: "/ws" });

const getAccessTokenFromCookie = (cookieHeader = "") => {
  const tokenCookie = cookieHeader
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("accessToken="));

  if (!tokenCookie) return null;

  try {
    return decodeURIComponent(tokenCookie.slice("accessToken=".length));
  } catch {
    return null;
  }
};

const getAccessUserIdFromToken = async (token) => {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type === "refresh") return null;
    const user = await User.findById(decoded.id).select("tokenVersion");
    if (!user || (decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) return null;
    return decoded?.id || null;
  } catch {
    return null;
  }
};

const computeLiveQueuePlaceholder = () => ({ tick: true });

wss.on("connection", async (ws, req) => {
  try {
    const token = getAccessTokenFromCookie(req.headers.cookie);
    const userId = await getAccessUserIdFromToken(token);

    if (!userId) {
      ws.close(1008, "Unauthorized");
      return;
    }

    ws._userId = userId;

    ws.on("message", async (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      if (msg?.type !== "subscribeLiveQueue") return;
      if (ws._liveQueueTimer) return;

      ws._liveQueueTimer = setInterval(() => {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({ type: "liveQueue:update", payload: computeLiveQueuePlaceholder() }));
        }
      }, 5000);
    });

    ws.on("close", () => {
      if (ws._liveQueueTimer) clearInterval(ws._liveQueueTimer);
    });

    ws.on("error", () => {
      if (ws._liveQueueTimer) clearInterval(ws._liveQueueTimer);
    });
  } catch {
    ws.close(1008, "Unauthorized");
  }
});

// Global safety nets — prevent process crash from unhandled rejections
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason instanceof Error ? reason.name : "UnknownError");
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err?.name || "UnknownError");
  process.exit(1);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`WebSocket server running at ws://localhost:${PORT}/ws`);
});

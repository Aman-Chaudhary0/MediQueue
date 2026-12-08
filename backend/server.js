import dns from "dns";
dns.setDefaultResultOrder("ipv4first");
console.log("DNS Order:", dns.getDefaultResultOrder());

import dotenv from "dotenv";
dotenv.config();

import http from "http";

const { validateEnvironment } = await import("./src/config/environment.js");
validateEnvironment();
const { default: connectDB } = await import("./src/db/db.js");
const { default: app } = await import("./src/app.js");
const { attachQueueWebSocket } = await import("./src/websocket/queueSocket.js");

try {
  await connectDB();
} catch (error) {
  console.error("Database connection failed; server not started.", error?.name || "UnknownError");
  process.exit(1);
}

const server = http.createServer(app);
attachQueueWebSocket(server);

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
  console.log(`Queue WebSocket endpoint available at ws://localhost:${PORT}/ws`);
});

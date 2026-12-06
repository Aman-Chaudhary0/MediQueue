import assert from "node:assert/strict";
import test from "node:test";
import { createLiveQueueSocket } from "./liveQueueSocket.js";

class MockWebSocket {
  static OPEN = 1;
  static instances = [];

  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sentMessages = [];
    MockWebSocket.instances.push(this);
  }

  send(message) {
    this.sentMessages.push(JSON.parse(message));
  }

  open() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  receive(message) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  disconnect(code) {
    this.readyState = 3;
    this.onclose?.({ code });
  }

  close() {
    this.disconnect(1000);
  }
}

test("live queue socket deduplicates events, reconnects on network loss, and stops on auth expiry", async () => {
  const originalWindow = globalThis.window;
  const originalWebSocket = globalThis.WebSocket;
  MockWebSocket.instances = [];
  globalThis.window = {
    location: { protocol: "http:", host: "localhost:5173" },
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  };
  globalThis.WebSocket = MockWebSocket;

  let tickCount = 0;
  const socketClient = createLiveQueueSocket({ onTick: () => { tickCount += 1; } });
  try {
    const firstSocket = MockWebSocket.instances[0];
    assert.equal(firstSocket.url, "ws://localhost:5173/ws");
    firstSocket.open();
    assert.deepEqual(firstSocket.sentMessages, [{ type: "subscribeLiveQueue" }]);

    const update = {
      type: "liveQueue:update",
      eventId: "queue-event-1",
      occurredAt: new Date().toISOString(),
    };
    firstSocket.receive(update);
    firstSocket.receive(update);
    assert.equal(tickCount, 1);
    assert.equal(firstSocket.sentMessages.length, 2);

    firstSocket.disconnect(1006);
    const reconnectDeadline = Date.now() + 2500;
    while (MockWebSocket.instances.length < 2 && Date.now() < reconnectDeadline) {
      await new Promise((resolve) => globalThis.setTimeout(resolve, 10));
    }
    assert.equal(MockWebSocket.instances.length, 2);
    MockWebSocket.instances[1].open();
    MockWebSocket.instances[1].disconnect(1008);
    await new Promise((resolve) => globalThis.setTimeout(resolve, 550));
    assert.equal(MockWebSocket.instances.length, 2);
  } finally {
    socketClient.close();
    globalThis.window = originalWindow;
    globalThis.WebSocket = originalWebSocket;
  }
});

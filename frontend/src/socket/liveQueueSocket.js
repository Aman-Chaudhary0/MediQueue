const MAX_RECONNECT_DELAY_MS = 30000;
const INITIAL_RECONNECT_DELAY_MS = 500;
const MAX_SEEN_EVENTS = 100;

export const createLiveQueueSocket = ({ onTick, onError } = {}) => {
  const proto = window.location.protocol === "https:" ? "wss://" : "ws://";
  const wsUrl = `${proto}${window.location.host}/ws`;
  const seenEventIds = new Set();
  let ws = null;
  let reconnectTimer = null;
  let reconnectAttempts = 0;
  let closed = false;

  const subscribe = () => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "subscribeLiveQueue" }));
    }
  };

  const scheduleReconnect = () => {
    if (closed || reconnectTimer) return;
    const delay = Math.min(
      MAX_RECONNECT_DELAY_MS,
      INITIAL_RECONNECT_DELAY_MS * (2 ** reconnectAttempts)
    );
    reconnectAttempts += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  };

  const connect = () => {
    if (closed) return;

    try {
      ws = new WebSocket(wsUrl);
    } catch (error) {
      onError?.(error);
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      reconnectAttempts = 0;
      subscribe();
    };

    ws.onmessage = (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch (error) {
        onError?.(error);
        return;
      }

      if (message?.type !== "liveQueue:update") return;
      if (message.eventId && seenEventIds.has(message.eventId)) return;
      if (message.eventId) {
        seenEventIds.add(message.eventId);
        if (seenEventIds.size > MAX_SEEN_EVENTS) {
          seenEventIds.delete(seenEventIds.values().next().value);
        }
      }

      onTick?.();
      subscribe();
    };

    ws.onerror = (error) => {
      onError?.(error);
      ws?.close();
    };

    ws.onclose = (event) => {
      if (event.code !== 1008) scheduleReconnect();
    };
  };

  connect();

  return {
    close: () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
      ws?.close();
    },
  };
};

import { useEffect, useEffectEvent, useState } from "react";

import { API_URL } from "../api/client";
import { parseRoomEvent, type RoomEvent } from "./roomEvents";

// Wait 1s before the first try again, then twice as long each time, up to 30s.
const FIRST_RETRY_DELAY_MILLISECONDS = 1_000;
const LONGEST_RETRY_DELAY_MILLISECONDS = 30_000;
// A little randomness, so everyone in a room doesn't reconnect at the same moment.
const MOST_RETRY_JITTER_MILLISECONDS = 500;

// The server's "don't try again" close codes (backend/apps/realtime/consumers.py): not logged
// in, not a member, left the room or it was deleted, session ended, too many open tabs.
const CLOSE_CODES_THAT_STOP_RETRYING = new Set([4401, 4403, 4404, 4410, 4429]);

/** "connecting" at first, "live" while connected, "reconnecting" after losing the connection. */
export type RoomSocketStatus = "connecting" | "live" | "reconnecting" | "stopped";

type Options = {
  roomId: number;
  /** Only members can connect (FRONTEND.md section 13). */
  isEnabled: boolean;
  onEvent: (event: RoomEvent) => void;
  /** Events may have been missed while the connection was down, so load the room again. */
  onReconnect: () => void;
};

/** `wss://api.oinkcast.com/ws/rooms/7/` in production, or this site's own host on a laptop (Vite forwards /ws). */
export function roomSocketUrl(roomId: number): string {
  const baseUrl = new URL(API_URL || window.location.origin);
  let socketProtocol = "ws:";
  if (baseUrl.protocol === "https:") {
    socketProtocol = "wss:";
  }
  return `${socketProtocol}//${baseUrl.host}/ws/rooms/${roomId}/`;
}

/**
 * Live updates for a room (FRONTEND.md section 13). The socket only receives: every action
 * goes through the normal API. When the connection drops, it tries again with a growing wait,
 * and loads the room again once it's back.
 */
export function useRoomSocket({ roomId, isEnabled, onEvent, onReconnect }: Options): RoomSocketStatus {
  const [status, setStatus] = useState<RoomSocketStatus>("connecting");
  // Always call the latest handlers, without opening a new connection when they change.
  const handleEvent = useEffectEvent(onEvent);
  const handleReconnect = useEffectEvent(onReconnect);

  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let failedTries = 0;
    let hasBeenLive = false;
    let isClosedByPage = false;

    function connect() {
      socket = new WebSocket(roomSocketUrl(roomId));

      socket.onopen = () => {
        failedTries = 0;
        setStatus("live");
        if (hasBeenLive) {
          handleReconnect();
        }
        hasBeenLive = true;
      };

      socket.onmessage = (message: MessageEvent) => {
        if (typeof message.data !== "string") {
          return;
        }
        const event = parseRoomEvent(message.data);
        if (event !== null) {
          handleEvent(event);
        }
      };

      socket.onclose = (closeEvent: CloseEvent) => {
        if (isClosedByPage) {
          return;
        }
        if (CLOSE_CODES_THAT_STOP_RETRYING.has(closeEvent.code)) {
          setStatus("stopped");
          return;
        }
        setStatus("reconnecting");
        retryTimer = setTimeout(connect, retryDelay(failedTries));
        failedTries += 1;
      };
    }

    connect();

    return () => {
      isClosedByPage = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
      }
      closeQuietly(socket);
    };
  }, [roomId, isEnabled]);

  return status;
}

/**
 * Stop listening to a socket the page doesn't need anymore. One that is still connecting is
 * closed once it opens: stopping a handshake halfway can leave the next socket stuck
 * "connecting" behind a proxy (it happened with Vite's, when React runs effects twice in development).
 */
function closeQuietly(socket: WebSocket | null) {
  if (socket === null) {
    return;
  }
  socket.onmessage = null;
  if (socket.readyState === WebSocket.CONNECTING) {
    socket.onopen = () => socket.close();
    return;
  }
  socket.close();
}

/** 1s, 2s, 4s, 8s... up to 30s, plus up to half a second at random. */
function retryDelay(failedTries: number): number {
  const growingDelay = FIRST_RETRY_DELAY_MILLISECONDS * 2 ** failedTries;
  const jitter = Math.random() * MOST_RETRY_JITTER_MILLISECONDS;
  return Math.min(growingDelay, LONGEST_RETRY_DELAY_MILLISECONDS) + jitter;
}

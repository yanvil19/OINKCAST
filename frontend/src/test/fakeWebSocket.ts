import { act } from "@testing-library/react";

/**
 * A stand-in for the browser's WebSocket, so tests never open real connections. Sockets stay
 * "connecting" until a test opens them, then the test plays the server: sending events and
 * closing the connection.
 */
export class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 3;
  static createdSockets: FakeWebSocket[] = [];

  url: string;
  readyState = FakeWebSocket.CONNECTING;
  isClosedByPage = false;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.createdSockets.push(this);
  }

  close() {
    this.isClosedByPage = true;
    this.readyState = FakeWebSocket.CLOSED;
  }

  /** The server accepted the connection. */
  open() {
    this.readyState = FakeWebSocket.OPEN;
    act(() => this.onopen?.(new Event("open")));
  }

  /** The server sent an event. */
  receive(event: Record<string, unknown>) {
    act(() => this.onmessage?.(new MessageEvent("message", { data: JSON.stringify(event) })));
  }

  /** The connection ended from the server's side (1006 is a lost connection). */
  closeFromServer(code: number) {
    this.readyState = FakeWebSocket.CLOSED;
    act(() => this.onclose?.(new CloseEvent("close", { code })));
  }
}

/** The newest socket the page opened, e.g. after a reconnect. */
export function latestSocket(): FakeWebSocket {
  const socket = FakeWebSocket.createdSockets.at(-1);
  if (socket === undefined) {
    throw new Error("The page didn't open a WebSocket.");
  }
  return socket;
}

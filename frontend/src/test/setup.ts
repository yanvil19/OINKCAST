// Runs before every test file (see `test.setupFiles` in vite.config.ts).
import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { fakeApi, takeUnansweredRequests } from "./fakeApi";
import { fakeDeviceColorScheme } from "./fakeDeviceColorScheme";
import { FakeWebSocket } from "./fakeWebSocket";

// Full-page tests can load a lazy route and several queries before an element appears.
configure({ asyncUtilTimeout: 5_000 });

// jsdom can't scroll, and React Router's <ScrollRestoration> scrolls on every page change.
// Without this, each test prints "Not implemented: Window's scrollTo() method".
window.scrollTo = () => {};
// jsdom has pointer events but not pointer capture, which the prediction deck's swipe uses.
Element.prototype.setPointerCapture = () => {};

beforeEach(() => {
  // Every test starts on a device that prefers the light theme...
  fakeDeviceColorScheme("light");
  // ...talking to a fake backend where nobody is logged in. Tests add their own answers.
  fakeApi();
  // Room pages open live updates. A fake socket never leaves the test.
  FakeWebSocket.createdSockets = [];
  vi.stubGlobal("WebSocket", FakeWebSocket);
});

// Testing Library only cleans up by itself when `afterEach` is a global, and our Vitest setup
// doesn't turn on globals. So remove whatever each test rendered here, and reset the saved
// theme and cookies, before the next test runs.
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  document.documentElement.classList.remove("dark");
  document.cookie = "csrftoken=; max-age=0; path=/";

  const unansweredRequests = takeUnansweredRequests();
  if (unansweredRequests.length > 0) {
    throw new Error(`The fake backend had no answer for: ${unansweredRequests.join(", ")}`);
  }
});

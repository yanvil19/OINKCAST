// Runs before every test file (see `test.setupFiles` in vite.config.ts).
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

import { fakeDeviceColorScheme } from "./fakeDeviceColorScheme";

// jsdom can't scroll, and React Router's <ScrollRestoration> scrolls on every page change.
// Without this, each test prints "Not implemented: Window's scrollTo() method".
window.scrollTo = () => {};

beforeEach(() => {
  // Every test starts on a device that prefers the light theme.
  fakeDeviceColorScheme("light");
});

// Testing Library only cleans up by itself when `afterEach` is a global, and our Vitest setup
// doesn't turn on globals. So remove whatever each test rendered here, and reset the saved
// theme, before the next test runs.
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.classList.remove("dark");
});

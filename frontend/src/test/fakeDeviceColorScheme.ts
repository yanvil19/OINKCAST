/**
 * jsdom has no `window.matchMedia`. This fake makes the "device" prefer a light or dark theme.
 * The test setup calls it with "light" before every test; a test can switch it to "dark".
 */
export function fakeDeviceColorScheme(colorScheme: "light" | "dark"): void {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: query === "(prefers-color-scheme: dark)" && colorScheme === "dark",
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}

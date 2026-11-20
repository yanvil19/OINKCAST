/**
 * The visitor's light or dark theme choice (STYLES.md section 1).
 * It's a per-browser convenience, so it lives in localStorage, not on the server.
 * public/theme-init.js reads the same key before the first paint: keep the two in sync.
 */
export type ThemePreference = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "oinkcast-theme";
export const DEVICE_DARK_QUERY = "(prefers-color-scheme: dark)";
// The class on <html> that switches the color tokens (styles/index.css).
const DARK_CLASS = "dark";

export function readThemePreference(): ThemePreference {
  let savedValue: string | null;
  try {
    savedValue = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    // Storage can be blocked (private windows, strict settings). Then the device setting decides.
    return "system";
  }

  if (savedValue === "light" || savedValue === "dark") {
    return savedValue;
  }
  return "system";
}

export function saveThemePreference(preference: ThemePreference): void {
  try {
    if (preference === "system") {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Storage is blocked: the choice still applies until the page is closed, it just isn't remembered.
  }
}

/** Whether a theme choice means dark colors right now. "system" follows the device. */
export function usesDarkTheme(preference: ThemePreference): boolean {
  const deviceWantsDark = window.matchMedia(DEVICE_DARK_QUERY).matches;
  return preference === "dark" || (preference === "system" && deviceWantsDark);
}

/** Whether the page shows the dark theme at the moment. */
export function isPageDark(): boolean {
  return document.documentElement.classList.contains(DARK_CLASS);
}

/** Turn the dark theme on or off for the whole page. */
export function applyThemePreference(preference: ThemePreference): void {
  document.documentElement.classList.toggle(DARK_CLASS, usesDarkTheme(preference));
}

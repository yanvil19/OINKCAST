/**
 * The visitor's light or dark theme choice (STYLES.md section 1).
 * It's a per-browser convenience, so it lives in localStorage, not on the server.
 * public/theme-init.js reads the same key before the first paint: keep the two in sync.
 */
export type ThemePreference = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "oinkcast-theme";
export const DEVICE_DARK_QUERY = "(prefers-color-scheme: dark)";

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

/** Turn the dark theme on or off for the whole page. */
export function applyThemePreference(preference: ThemePreference): void {
  const deviceWantsDark = window.matchMedia(DEVICE_DARK_QUERY).matches;
  const useDark = preference === "dark" || (preference === "system" && deviceWantsDark);
  document.documentElement.classList.toggle("dark", useDark);
}

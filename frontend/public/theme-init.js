// Picks the light or dark theme before the page is drawn, so dark-theme visitors never see a white flash.
// It's a plain script (not bundled with the app) because it has to run before React loads.
// Keep the storage key and values in sync with src/features/theme/themePreference.ts.
(function applySavedTheme() {
  let savedPreference;
  try {
    savedPreference = window.localStorage.getItem("oinkcast-theme");
  } catch {
    // Storage can be blocked (private windows, strict settings). Then the device setting decides.
    savedPreference = null;
  }

  const deviceWantsDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const useDark = savedPreference === "dark" || (savedPreference !== "light" && deviceWantsDark);
  document.documentElement.classList.toggle("dark", useDark);
})();

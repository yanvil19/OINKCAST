import { useEffect, useState } from "react";

import {
  applyThemePreference,
  DEVICE_DARK_QUERY,
  readThemePreference,
  saveThemePreference,
  type ThemePreference,
} from "./themePreference";

/** The current theme choice, and a function to change it. Applies the choice to the page. */
export function useThemePreference() {
  const [preference, setPreference] = useState<ThemePreference>(readThemePreference);

  useEffect(() => {
    applyThemePreference(preference);
    if (preference !== "system") {
      return;
    }

    // While following the device, switch as soon as the device switches (for example at sunset).
    const deviceDarkQuery = window.matchMedia(DEVICE_DARK_QUERY);
    function handleDeviceThemeChange() {
      applyThemePreference("system");
    }
    deviceDarkQuery.addEventListener("change", handleDeviceThemeChange);
    return () => {
      deviceDarkQuery.removeEventListener("change", handleDeviceThemeChange);
    };
  }, [preference]);

  function choosePreference(newPreference: ThemePreference) {
    saveThemePreference(newPreference);
    setPreference(newPreference);
  }

  return { preference, choosePreference };
}

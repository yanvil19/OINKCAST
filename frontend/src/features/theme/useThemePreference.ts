import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

import { paintThemeChange } from "./themePaint";
import {
  applyThemePreference,
  DEVICE_DARK_QUERY,
  isPageDark,
  readThemePreference,
  saveThemePreference,
  usesDarkTheme,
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

    function switchTheme() {
      applyThemePreference(newPreference);
      // Update the toggle now too: the theme paint takes its pictures of the new look
      // as soon as this function returns.
      flushSync(() => {
        setPreference(newPreference);
      });
    }

    const willChangeColors = usesDarkTheme(newPreference) !== isPageDark();
    if (willChangeColors) {
      // The pig cursor paints the new colors over the page (STYLES.md section 10).
      paintThemeChange(switchTheme);
    } else {
      switchTheme();
    }
  }

  return { preference, choosePreference };
}

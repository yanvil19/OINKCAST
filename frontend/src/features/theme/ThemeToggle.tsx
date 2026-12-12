import type { ReactNode } from "react";

import { MonitorIcon, MoonIcon, SunIcon } from "../../components/Icons";
import type { ThemePreference } from "./themePreference";
import { useThemePreference } from "./useThemePreference";

const THEME_OPTIONS: { preference: ThemePreference; label: string; icon: ReactNode }[] = [
  { preference: "system", label: "System", icon: <MonitorIcon /> },
  { preference: "light", label: "Light", icon: <SunIcon /> },
  { preference: "dark", label: "Dark", icon: <MoonIcon /> },
];

// The 32px face sits inside a 44px tap target (STYLES.md section 11).
const OPTION_CLASSES =
  "-my-1.5 inline-flex h-11 w-11 items-center justify-center rounded-sm transition-colors [--button-cap-radius:16px] [--button-inset-y:6px]";
const SELECTED_OPTION_CLASSES = `${OPTION_CLASSES} button-fill-ink text-page`;
const OTHER_OPTION_CLASSES = `${OPTION_CLASSES} text-ink-faint hover:text-ink`;

/** Lets the visitor pick the light or dark theme, or follow their device (STYLES.md section 1). */
export function ThemeToggle() {
  const { preference, choosePreference } = useThemePreference();

  return (
    <div role="group" aria-label="Color theme" className="inline-flex rounded-md border border-line p-0.5">
      {THEME_OPTIONS.map((option) => {
        const isSelected = option.preference === preference;
        let optionClasses = OTHER_OPTION_CLASSES;
        if (isSelected) {
          optionClasses = SELECTED_OPTION_CLASSES;
        }

        return (
          <button
            key={option.preference}
            type="button"
            // The icon has no text, so the label names the button for screen readers,
            // and the title shows the same word when hovering with a mouse.
            aria-label={option.label}
            title={option.label}
            aria-pressed={isSelected}
            onClick={() => choosePreference(option.preference)}
            className={optionClasses}
          >
            {option.icon}
          </button>
        );
      })}
    </div>
  );
}

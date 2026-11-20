import type { ThemePreference } from "./themePreference";
import { useThemePreference } from "./useThemePreference";

const THEME_OPTIONS: { preference: ThemePreference; label: string }[] = [
  { preference: "system", label: "System" },
  { preference: "light", label: "Light" },
  { preference: "dark", label: "Dark" },
];

// min-h-11 keeps every option at least 44px tall, big enough to tap (STYLES.md section 11).
const OPTION_CLASSES = "mono-label inline-flex min-h-11 items-center rounded-full px-4 transition-colors";
const SELECTED_OPTION_CLASSES = `${OPTION_CLASSES} bg-ink text-page`;
const OTHER_OPTION_CLASSES = `${OPTION_CLASSES} text-ink-faint hover:text-ink`;

/** Lets the visitor pick the light or dark theme, or follow their device (STYLES.md section 1). */
export function ThemeToggle() {
  const { preference, choosePreference } = useThemePreference();

  return (
    <div role="group" aria-label="Color theme" className="inline-flex rounded-full border border-line p-1">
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
            aria-pressed={isSelected}
            onClick={() => choosePreference(option.preference)}
            className={optionClasses}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

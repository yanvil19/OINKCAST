// Shared by TextInput and TextArea, so both fields look and move the same (STYLES.md section 7).

// The icon and label sit on the field's top border by default: smaller, centered on the
// border line, with a Page background that hides the line behind them. They only sit inside
// the field at full size, like a placeholder, while the field is empty and not focused.
// They slide between the two in 200ms, or instantly for people who turn off animations.
//
// Measurements: the label is 24px tall at top-3 (12px), so its middle is the field's middle
// (24px). Moving it up 24px (-translate-y-6) puts its middle on the border.
export const FIELD_LABEL_CLASSES =
  "pointer-events-none absolute top-3 left-2 flex origin-left items-center gap-2 bg-page px-1 " +
  "text-base leading-6 text-ink-faint " +
  "-translate-y-6 scale-75 transition duration-200 ease-out motion-reduce:transition-none " +
  "peer-focus:text-ink " +
  "peer-[:placeholder-shown:not(:focus)]:translate-y-0 peer-[:placeholder-shown:not(:focus)]:scale-100";

// Shared by text inputs, text areas, and selects (STYLES.md section 7).
export const FIELD_WRAPPER_CLASSES = "relative flex min-w-0 flex-col";
export const FIELD_CONTROL_CLASSES =
  "field-control peer block w-full min-w-0 rounded-lg border border-ink-faint bg-page text-base text-ink";

// Wide layouts with a cursor float the label over the field. The touch layout in index.css
// places the label on its own line.
export const FIELD_LABEL_CLASSES =
  "field-label pointer-events-none absolute top-3 left-2 flex origin-left items-center gap-2 bg-page px-1 " +
  "text-base leading-6 text-ink-faint " +
  "-translate-y-6 scale-75 transition duration-200 ease-out motion-reduce:transition-none " +
  "peer-focus:text-ink " +
  "peer-[:placeholder-shown:not(:focus)]:translate-y-0 peer-[:placeholder-shown:not(:focus)]:scale-100";

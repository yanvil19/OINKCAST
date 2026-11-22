/**
 * A round chip around a hidden radio button, to choose one of a few options (an answer, a
 * timer). Ink when chosen. The radio button itself is hidden, so the chip shows the keyboard focus.
 */
export const CHOICE_CHIP_CLASSES =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-page px-4 transition-colors has-checked:border-ink has-checked:bg-ink has-checked:text-page has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";

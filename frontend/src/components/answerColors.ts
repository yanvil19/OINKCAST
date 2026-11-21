// Answer colors in order (STYLES.md section 2, "Prediction answer colors"): answer 1 is Sky,
// answer 2 Bubblegum, and so on. Full class names, so Tailwind finds them.
const ANSWER_COLOR_CLASSES = [
  "bg-sky",
  "bg-bubblegum",
  "bg-mint",
  "bg-lemon",
  "bg-lavender",
  "bg-peach",
  "bg-seafoam",
  "bg-rose",
  "bg-latte",
  "bg-fog",
];

/** The background class for an answer, by its place in the prediction (0 for the first). */
export function answerColorClass(answerIndex: number): string {
  return ANSWER_COLOR_CLASSES[answerIndex % ANSWER_COLOR_CLASSES.length] ?? "bg-sky";
}

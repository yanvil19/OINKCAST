import type { ReactNode } from "react";

type NoticeTone = "error" | "info" | "success" | "warning";

type Props = {
  tone: NoticeTone;
  children: ReactNode;
};

// Pastel role colors with On Pastel text, in both themes (STYLES.md sections 2 and 3).
const TONE_CLASSES: Record<NoticeTone, string> = {
  error: "bg-rose",
  info: "bg-sky",
  success: "bg-mint",
  warning: "bg-peach",
};

/**
 * A short message inside a page, like a form error. Screen readers read errors out right
 * away (`alert`) and other notices when they get a moment (`status`).
 */
export function Notice({ tone, children }: Props) {
  let role = "status";
  if (tone === "error") {
    role = "alert";
  }

  return (
    <div role={role} className={`rounded-lg px-4 py-3 text-sm text-on-pastel ${TONE_CLASSES[tone]}`}>
      {children}
    </div>
  );
}

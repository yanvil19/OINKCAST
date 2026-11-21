import type { ReactNode } from "react";

type NoticeTone = "error" | "info" | "success" | "warning";

type Props = {
  tone: NoticeTone;
  children: ReactNode;
  /**
   * False for messages that are part of what the page shows, not news, like the result
   * of a past prediction: screen readers then read them in order with everything else.
   */
  shouldAnnounce?: boolean;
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
export function Notice({ tone, children, shouldAnnounce = true }: Props) {
  let role: string | undefined = "status";
  if (tone === "error") {
    role = "alert";
  }
  if (!shouldAnnounce) {
    role = undefined;
  }

  return (
    <div role={role} className={`rounded-lg px-4 py-3 text-sm text-on-pastel ${TONE_CLASSES[tone]}`}>
      {children}
    </div>
  );
}

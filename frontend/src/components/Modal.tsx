import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Everything a keyboard can reach inside the dialog.
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type Props = {
  title: string;
  /** Called on Escape, a click on the dimmed background, or a Cancel button inside. */
  onClose: () => void;
  /**
   * False for a long form: then a stray click on the dimmed background doesn't throw away what
   * was typed, and only Escape or a button inside closes it.
   */
  shouldCloseOnScrimClick?: boolean;
  children: ReactNode;
};

/**
 * A dialog on a dimmed background (STYLES.md section 7, `Modal`): a card in the middle of the
 * screen. The keyboard stays inside it (Tab goes round), Escape closes it, and the focus goes
 * back where it was when it closes.
 */
export function Modal({ title, onClose, shouldCloseOnScrimClick = true, children }: Props) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const focusBeforeOpening = document.activeElement;
    const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    firstFocusable?.focus();

    return () => {
      if (focusBeforeOpening instanceof HTMLElement) {
        focusBeforeOpening.focus();
      }
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key === "Tab") {
      keepFocusInside(event);
    }
  }

  function keepFocusInside(event: KeyboardEvent<HTMLDivElement>) {
    const focusables = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? []);
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (first === undefined || last === undefined) {
      return;
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
      onMouseDown={(event) => {
        // Only a click on the background itself, not one that started inside the card.
        if (shouldCloseOnScrimClick && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
        className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-line bg-page p-6 text-ink shadow-card-hover"
      >
        <h2 id={titleId} className="text-xl">
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

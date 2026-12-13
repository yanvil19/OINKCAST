import type { ReactNode } from "react";

/** Filled (Ink) for "Owner" or "Admin", outline for "Mod" or "Waiting for result". */
type BadgeLook = "filled" | "outline";

const LOOK_CLASSES: Record<BadgeLook, string> = {
  filled: "bg-ink text-page",
  outline: "border border-ink text-ink",
};

type Props = {
  children: ReactNode;
  look?: BadgeLook;
};

/** A small label pill, like "Owner", "Mod" or "Waiting for result" (STYLES.md section 7). */
export function Badge({ children, look = "filled" }: Props) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 mono-label ${LOOK_CLASSES[look]}`}
    >
      {children}
    </span>
  );
}

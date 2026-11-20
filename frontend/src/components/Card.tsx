import type { ReactNode } from "react";

import { joinClassNames } from "./joinClassNames";

type Props = {
  children: ReactNode;
  className?: string;
};

const CARD_CLASSES = "rounded-xl border border-line bg-page p-4 shadow-card sm:p-6";

/** A bordered panel with soft corners (STYLES.md section 7). */
export function Card({ children, className }: Props) {
  return <div className={joinClassNames(CARD_CLASSES, className)}>{children}</div>;
}

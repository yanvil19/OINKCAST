import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
};

/** A small filled label pill, like "Owner" or "Admin" (STYLES.md section 7). */
export function Badge({ children }: Props) {
  return (
    <span className="inline-flex items-center rounded-full bg-ink px-3 py-1 mono-label text-page">
      {children}
    </span>
  );
}

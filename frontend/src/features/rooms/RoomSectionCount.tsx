import type { ReactNode } from "react";

type Props = {
  icon: ReactNode;
  count: number | undefined;
  description?: string;
  limit?: number;
};

/** A section total beside its label. Wait for the room data before displaying a number. */
export function RoomSectionCount({ icon, count, description, limit }: Props) {
  let countText = count?.toLocaleString("en");
  if (countText !== undefined && limit !== undefined) {
    countText = `${countText} / ${limit.toLocaleString("en")}`;
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-sm leading-none font-medium">
      {icon}
      {countText !== undefined && <span>{countText}</span>}
      {count !== undefined && description && <span className="sr-only">{` ${description}`}</span>}
    </span>
  );
}

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import type { Page } from "../../api/pagination";
import { PagedList } from "../../components/PagedList";

type Props<Item extends { id: number }> = {
  list: UseQueryResult<Page<Item>>;
  page: number;
  onPageChange: (page: number) => void;
  /** Names the list for screen readers, e.g. "Reports". */
  label: string;
  emptyText: string;
  renderItem: (item: Item) => ReactNode;
};

/** A moderation queue, one page at a time. */
export function QueueList<Item extends { id: number }>({
  list,
  page,
  onPageChange,
  label,
  emptyText,
  renderItem,
}: Props<Item>) {
  return (
    <PagedList
      list={list}
      page={page}
      onPageChange={onPageChange}
      label={label}
      loadingText="Loading..."
      empty={<p className="text-ink-soft">{emptyText}</p>}
    >
      {(queuePage) => (
        <ul aria-label={label} className="space-y-4">
          {queuePage.items.map((item) => (
            <li key={item.id}>{renderItem(item)}</li>
          ))}
        </ul>
      )}
    </PagedList>
  );
}

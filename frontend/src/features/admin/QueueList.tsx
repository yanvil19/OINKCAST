import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { describeApiError } from "../../api/client";
import type { Page } from "../../api/pagination";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";

type Props<Item extends { id: number }> = {
  list: UseInfiniteQueryResult<InfiniteData<Page<Item>>>;
  /** Names the list for screen readers, e.g. "Reports". */
  label: string;
  emptyText: string;
  renderItem: (item: Item) => ReactNode;
};

/** A moderation queue: loading, error with "Try again", empty text, the items and "Show more". */
export function QueueList<Item extends { id: number }>({ list, label, emptyText, renderItem }: Props<Item>) {
  if (list.isPending) {
    return <p className="text-ink-soft">Loading...</p>;
  }

  if (list.isError) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{describeApiError(list.error)}</Notice>
        <Button onClick={() => void list.refetch()}>Try again</Button>
      </div>
    );
  }

  const items = list.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return <p className="text-ink-soft">{emptyText}</p>;
  }

  return (
    <div className="space-y-4">
      <ul aria-label={label} className="space-y-4">
        {items.map((item) => (
          <li key={item.id}>{renderItem(item)}</li>
        ))}
      </ul>
      {list.hasNextPage && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}
    </div>
  );
}

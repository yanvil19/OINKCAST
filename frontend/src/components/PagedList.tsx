import type { UseQueryResult } from "@tanstack/react-query";
import { useRef, type ReactNode } from "react";

import { describeApiError } from "../api/client";
import { countPages, type Page } from "../api/pagination";
import { LoadError } from "./LoadError";
import { Notice } from "./Notice";
import { Pagination } from "./Pagination";

type Props<ListPage extends Page<unknown>> = {
  /** The page showing, from `usePagedQuery`. */
  list: UseQueryResult<ListPage>;
  /** The page asked for, from `usePageNumber` or `usePageInAddress`. */
  page: number;
  onPageChange: (page: number) => void;
  /** Names the page controls for screen readers, e.g. "Coin history". */
  label: string;
  /** Shown while the first page loads. Nothing shows without it. */
  loadingText?: string;
  /** Shown when the whole list is empty. */
  empty: ReactNode;
  /** Draws the items of the page showing. */
  children: (listPage: ListPage) => ReactNode;
};

/**
 * A list that shows (and loads) one page at a time: loading, error with "Try again", the empty
 * message, the page's items, and the page controls under them. While another page loads, the
 * last one stays, faded and not clickable.
 */
export function PagedList<ListPage extends Page<unknown>>({
  list,
  page,
  onPageChange,
  label,
  loadingText,
  empty,
  children,
}: Props<ListPage>) {
  const topRef = useRef<HTMLDivElement>(null);

  if (list.isPending) {
    return <LoadingLine text={loadingText} />;
  }

  if (list.isLoadingError) {
    return <LoadError error={list.error} onTryAgain={() => void list.refetch()} />;
  }

  const listPage = list.data;
  const isWaitingForPage = list.isPlaceholderData;
  if (listPage.items.length === 0) {
    // An empty page that stayed from the last search says nothing about the new one.
    return isWaitingForPage ? <LoadingLine text={loadingText} /> : <>{empty}</>;
  }

  function changePage(nextPage: number) {
    onPageChange(nextPage);
    // The controls are under the list, so each new page starts from the list's top.
    const top = topRef.current;
    if (top !== null && top.getBoundingClientRect().top < 0) {
      top.scrollIntoView();
    }
  }

  return (
    <div ref={topRef} className="scroll-mt-4 space-y-4">
      {/* Loading the page again failed. What it showed before is still useful. */}
      {list.isRefetchError && <Notice tone="error">{describeApiError(list.error)}</Notice>}
      <div
        aria-busy={isWaitingForPage}
        inert={isWaitingForPage}
        className={isWaitingForPage ? "opacity-60" : undefined}
      >
        {children(listPage)}
      </div>
      <Pagination
        label={label}
        // The page asked for shows as chosen right away. The server may answer with an earlier
        // one, when the list got shorter.
        page={isWaitingForPage ? page : listPage.page}
        pageCount={countPages(listPage)}
        onChange={changePage}
      />
    </div>
  );
}

function LoadingLine({ text }: { text: string | undefined }) {
  if (text === undefined) {
    return null;
  }
  return <p className="text-ink-soft">{text}</p>;
}

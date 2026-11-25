import { useCallback, useState } from "react";

/**
 * Which page of a list is showing, for a list that's one part of its screen. It starts over at
 * page 1 when `listName` changes, e.g. for a new search or another filter.
 */
export function usePageNumber(listName = ""): [number, (page: number) => void] {
  const [place, setPlace] = useState({ listName, page: 1 });
  const goToPage = useCallback((page: number) => setPlace({ listName, page }), [listName]);

  const isSameList = place.listName === listName;
  return [isSameList ? place.page : 1, goToPage];
}

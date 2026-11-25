import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Page } from "../api/pagination";
import { usePagedQuery } from "../hooks/usePagedQuery";
import { usePageNumber } from "../hooks/usePageNumber";
import { createQueryClient } from "../queryClient";
import { samplePage } from "../test/sampleData";
import { PagedList } from "./PagedList";

const LIST_KEY = ["snacks"];

type FetchPage = (page: number) => Promise<Page<string>>;

function SnackList({ fetchPage, shelf }: { fetchPage: FetchPage; shelf: string }) {
  const [page, goToPage] = usePageNumber(shelf);
  const list = usePagedQuery({ listKey: [...LIST_KEY, shelf], page, fetchPage });

  return (
    <PagedList
      list={list}
      page={page}
      onPageChange={goToPage}
      label="Snacks"
      loadingText="Loading snacks..."
      empty={<p>No snacks left.</p>}
    >
      {(snackPage) => (
        <ul>
          {snackPage.items.map((snack) => (
            <li key={snack}>{snack}</li>
          ))}
        </ul>
      )}
    </PagedList>
  );
}

function renderSnacks(fetchPage: FetchPage) {
  const queryClient = createQueryClient({ queries: { retry: false } });
  const listFor = (shelf: string) => (
    <QueryClientProvider client={queryClient}>
      <SnackList fetchPage={fetchPage} shelf={shelf} />
    </QueryClientProvider>
  );
  const { rerender } = render(listFor("top shelf"));
  return {
    user: userEvent.setup(),
    refresh: () => act(() => queryClient.invalidateQueries({ queryKey: LIST_KEY })),
    showShelf: (shelf: string) => rerender(listFor(shelf)),
  };
}

/** 25 snacks, 10 on each page. Only the first of each page is listed here. */
function samplePageOfSnacks(page: number): Page<string> {
  return samplePage([`Snack ${(page - 1) * 10 + 1}`], { page, page_size: 10, count: 25 });
}

describe("PagedList", () => {
  it("says it's loading, then shows the page and its controls", async () => {
    renderSnacks((page) => Promise.resolve(samplePageOfSnacks(page)));

    expect(screen.getByText("Loading snacks...")).toBeInTheDocument();
    expect(await screen.findByText("Snack 1")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("shows the empty message, with no page controls, when there's nothing", async () => {
    renderSnacks(() => Promise.resolve(samplePage<string>([])));

    expect(await screen.findByText("No snacks left.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("offers to try again when the page can't be loaded", async () => {
    let isServerDown = true;
    const { user } = renderSnacks((page) => {
      if (isServerDown) {
        return Promise.reject(new Error("down"));
      }
      return Promise.resolve(samplePageOfSnacks(page));
    });
    const tryAgainButton = await screen.findByRole("button", { name: "Try again" });
    isServerDown = false;

    await user.click(tryAgainButton);

    expect(await screen.findByText("Snack 1")).toBeInTheDocument();
  });

  it("keeps the page on screen when loading it again fails", async () => {
    let isServerDown = false;
    const { refresh } = renderSnacks((page) => {
      if (isServerDown) {
        return Promise.reject(new Error("down"));
      }
      return Promise.resolve(samplePageOfSnacks(page));
    });
    await screen.findByText("Snack 1");
    isServerDown = true;

    await refresh();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Snack 1")).toBeInTheDocument();
  });

  it("starts over at the first page of another list", async () => {
    const { user, showShelf } = renderSnacks((page) => Promise.resolve(samplePageOfSnacks(page)));
    await user.click(await screen.findByRole("button", { name: "Page 3" }));
    await screen.findByText("Snack 21");

    showShelf("bottom shelf");

    expect(await screen.findByText("Snack 1")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("shows the server's last page when the list got shorter", async () => {
    let pageCount = 3;
    const { user, refresh } = renderSnacks((page) => {
      const existingPage = Math.min(page, pageCount);
      return Promise.resolve({ ...samplePageOfSnacks(existingPage), count: pageCount * 10 });
    });
    await user.click(await screen.findByRole("button", { name: "Page 3" }));
    await screen.findByText("Snack 21");
    pageCount = 2;

    await refresh();

    expect(await screen.findByText("Snack 11")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });
});

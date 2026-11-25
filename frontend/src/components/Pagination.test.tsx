import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Pagination } from "./Pagination";

function renderPagination(page: number, pageCount: number) {
  const onChange = vi.fn();
  render(<Pagination label="Coin history" page={page} pageCount={pageCount} onChange={onChange} />);
  return { onChange, user: userEvent.setup() };
}

describe("Pagination", () => {
  it("has no controls for a list with a single page", () => {
    renderPagination(1, 1);

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("says which page is showing", () => {
    renderPagination(1_200, 1_500);

    expect(screen.getByRole("navigation", { name: "Coin history pages" })).toBeInTheDocument();
    expect(screen.getByText("Page 1,200 of 1,500")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page 1,200" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Page 1,500" })).not.toHaveAttribute("aria-current");
  });

  it("goes to the page before, the page after, or any page offered", async () => {
    const { onChange, user } = renderPagination(6, 12);

    await user.click(screen.getByRole("button", { name: "Previous page" }));
    await user.click(screen.getByRole("button", { name: "Next page" }));
    await user.click(screen.getByRole("button", { name: "Page 12" }));

    expect(onChange.mock.calls).toEqual([[5], [7], [12]]);
  });

  it("can't go past the first or the last page", () => {
    renderPagination(1, 2);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
  });

  it("can't go past the last page", () => {
    renderPagination(2, 2);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });
});

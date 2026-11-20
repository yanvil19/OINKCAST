import { render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, it } from "vitest";

import { routes } from "./routes";

function renderAppAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

describe("routes", () => {
  it("shows the not-found page for an address that isn't a page", async () => {
    renderAppAt("/no-such-page");

    expect(await screen.findByRole("heading", { name: "Oink? Page not found" })).toBeInTheDocument();
  });

  it("shows the coins disclaimer in the footer", async () => {
    renderAppAt("/");

    expect(await screen.findByText(/they have no real-world value/)).toBeInTheDocument();
  });
});

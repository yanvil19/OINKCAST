import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderApp } from "./test/renderApp";

describe("routes", () => {
  it("shows the not-found page for an address that isn't a page", async () => {
    renderApp("/no-such-page");

    expect(await screen.findByRole("heading", { name: "Oink? Page not found" })).toBeInTheDocument();
  });

  it("shows the coins disclaimer in the footer", async () => {
    renderApp("/");

    expect(await screen.findByText(/they have no real-world value/)).toBeInTheDocument();
  });
});

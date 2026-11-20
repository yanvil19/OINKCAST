import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../test/fakeApi";
import { renderApp } from "../test/renderApp";
import { sampleMe } from "../test/sampleData";

describe("HomePage", () => {
  it("welcomes visitors to Oinkcast", async () => {
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Welcome to Oinkcast" })).toBeInTheDocument();
  });

  it("welcomes a logged-in player by username", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ username: "test_player" }) } });

    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Welcome back, test_player" })).toBeInTheDocument();
  });
});

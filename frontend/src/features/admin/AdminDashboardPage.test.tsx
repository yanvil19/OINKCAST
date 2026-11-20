import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe } from "../../test/sampleData";

describe("AdminDashboardPage", () => {
  it("welcomes an Oinkcast Admin", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ username: "test_admin", is_admin: true }) } });

    renderApp("/admin");

    expect(await screen.findByRole("heading", { name: "Welcome, test_admin" })).toBeInTheDocument();
    expect(screen.getByText("Oinkcast Admin")).toBeInTheDocument();
  });

  it("welcomes the Super Admin and mentions managing admins", async () => {
    fakeApi({
      "GET /api/me": {
        status: 200,
        body: sampleMe({ username: "test_superadmin", is_admin: true, is_super_admin: true }),
      },
    });

    renderApp("/admin");

    expect(await screen.findByRole("heading", { name: "Welcome, test_superadmin" })).toBeInTheDocument();
    expect(screen.getByText("Super Admin")).toBeInTheDocument();
    expect(screen.getByText(/you can also add or remove admins/)).toBeInTheDocument();
  });

  it("shows the not-found page to players", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ is_admin: false }) } });

    renderApp("/admin");

    expect(await screen.findByRole("heading", { name: "Oink? Page not found" })).toBeInTheDocument();
  });

  it("sends visitors to the login page", async () => {
    const { router } = renderApp("/admin");

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });
});

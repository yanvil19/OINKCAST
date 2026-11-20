import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi, NOT_LOGGED_IN_ANSWER } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe } from "../../test/sampleData";

describe("HeaderAccount", () => {
  it("shows visitors a link to the login page", async () => {
    renderApp("/");

    expect(await screen.findByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });

  it("shows admins a link to the admin dashboard", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ is_admin: true }) } });

    renderApp("/");

    expect(await screen.findByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
  });

  it("doesn't show players the admin link", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ is_admin: false }) } });

    renderApp("/");

    expect(await screen.findByRole("button", { name: "Log out" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("logs the player out and takes them to the login page", async () => {
    let isLoggedIn = true;
    fakeApi({
      "GET /api/me": () =>
        isLoggedIn ? { status: 200, body: sampleMe({ username: "oinker" }) } : NOT_LOGGED_IN_ANSWER,
      "DELETE /_allauth/browser/v1/auth/session": () => {
        isLoggedIn = false;
        return { status: 401, body: { status: 401, data: { flows: [] }, meta: { is_authenticated: false } } };
      },
    });
    const { user, router } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(screen.queryByText(/oinker/)).not.toBeInTheDocument();
  });

  it("lets the player log straight back in after logging out", async () => {
    let isLoggedIn = true;
    fakeApi({
      "GET /api/me": () =>
        isLoggedIn ? { status: 200, body: sampleMe({ username: "oinker" }) } : NOT_LOGGED_IN_ANSWER,
      "DELETE /_allauth/browser/v1/auth/session": () => {
        isLoggedIn = false;
        return { status: 401, body: { status: 401, data: { flows: [] }, meta: { is_authenticated: false } } };
      },
      "POST /_allauth/browser/v1/auth/login": () => {
        isLoggedIn = true;
        return { status: 200, body: { status: 200, data: {}, meta: { is_authenticated: true } } };
      },
    });
    const { user, router } = renderApp("/");
    await user.click(await screen.findByRole("button", { name: "Log out" }));

    await user.type(await screen.findByLabelText("Email"), "oinker@example.com");
    await user.type(screen.getByLabelText("Password"), "oink-oink-123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(await screen.findByRole("heading", { name: "Welcome back, oinker" })).toBeInTheDocument();
  });
});

import { screen } from "@testing-library/react";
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

  it("logs the player out and shows the Log in link again", async () => {
    let isLoggedIn = true;
    fakeApi({
      "GET /api/me": () =>
        isLoggedIn ? { status: 200, body: sampleMe({ username: "oinker" }) } : NOT_LOGGED_IN_ANSWER,
      "DELETE /_allauth/browser/v1/auth/session": () => {
        isLoggedIn = false;
        return { status: 401, body: { status: 401, data: { flows: [] }, meta: { is_authenticated: false } } };
      },
    });
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByText("oinker")).not.toBeInTheDocument();
  });
});

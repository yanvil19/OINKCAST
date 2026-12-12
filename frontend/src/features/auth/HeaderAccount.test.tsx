import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleDesign, sampleMe } from "../../test/sampleData";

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

    expect(await screen.findByRole("link", { name: "Your profile" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("shows my own frame once players may see it", async () => {
    fakeApi({
      "GET /api/me": {
        status: 200,
        body: sampleMe({ username: "oinker", frame: sampleDesign("#D0E8C5") }),
      },
    });

    renderApp("/");

    const profileLink = await screen.findByRole("link", { name: "Your profile" });
    expect(profileLink.querySelector("rect")).toHaveAttribute("fill", "#D0E8C5");
    expect(profileLink).not.toHaveTextContent("oinker");
  });

  it("toggles the speaker between sound waves and a muted slash", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe() } });
    const { user } = renderApp("/");

    const button = await screen.findByRole("button", { name: "Mute sounds", pressed: false });
    expect(button.querySelector('path[d="M3 3l18 18"]')).not.toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button.querySelector('path[d="M3 3l18 18"]')).toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button.querySelector('path[d="M3 3l18 18"]')).not.toBeInTheDocument();
  });

  it("links players to their profile, where they log out, instead of a Log out button", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe() } });

    renderApp("/");

    expect(await screen.findByRole("link", { name: "Your profile" })).toHaveAttribute("href", "/profile");
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
  });
});

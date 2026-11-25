import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleNewPlayer, sampleSiteConfig } from "../../test/sampleData";

describe("Legal and help pages", () => {
  it.each([
    ["/terms", "Terms of Service"],
    ["/privacy", "Privacy Policy"],
    ["/rules", "Community Rules"],
  ])("shows %s to visitors as a final page, not a draft", async (path, heading) => {
    renderApp(path);

    expect(await screen.findByRole("heading", { name: heading, level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/Draft/)).not.toBeInTheDocument();
  });

  it("says in the Community Rules that usernames and everything people draw are checked", async () => {
    renderApp("/rules");

    expect(
      await screen.findByText(
        /Usernames, the text in public rooms, every coin design and every pixel frame are also checked/,
      ),
    ).toBeInTheDocument();
  });

  it("says in the Privacy Policy who sees a pixel frame", async () => {
    renderApp("/privacy");

    expect(
      await screen.findByText(/Other players see your username, profile picture and pixel frame/),
    ).toBeInTheDocument();
  });

  it("puts the minimum age from the system settings in the Terms", async () => {
    fakeApi({ "GET /api/config": { status: 200, body: sampleSiteConfig({ minimum_age: 21 }) } });

    renderApp("/terms");

    expect(await screen.findByText(/You must be at least 21 years old/)).toBeInTheDocument();
  });

  it("explains the daily gift with the amount from the system settings", async () => {
    const config = sampleSiteConfig();
    config.limits.daily_gift_coins = 75;
    fakeApi({ "GET /api/config": { status: 200, body: config } });

    renderApp("/help");

    expect(await screen.findByText(/Open the daily gift box for 75 more coins/)).toBeInTheDocument();
  });

  it("works out a reward example on the help page", async () => {
    renderApp("/help");

    expect(
      await screen.findByText("Your share of the other coins: 100 × 200 ÷ 400 = 50."),
    ).toBeInTheDocument();
  });

  it("lets a player read the Terms before finishing the welcome step", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleNewPlayer() } });

    const { router } = renderApp("/terms");

    expect(await screen.findByRole("heading", { name: "Terms of Service", level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/terms");
  });
});

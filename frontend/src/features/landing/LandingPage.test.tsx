import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleLandingStats, sampleMe, sampleNewPlayer } from "../../test/sampleData";

const PRESENCE_REQUEST_PATH = "/api/me/presence";

describe("LandingPage", () => {
  it("shows visitors the coins in every piggy bank", async () => {
    fakeApi({ "GET /api/landing": { status: 200, body: sampleLandingStats({ total_coins: 1_250_000 }) } });

    renderApp("/");

    expect(await screen.findByText("1,250,000 coins")).toBeInTheDocument();
    expect(screen.getByText("Coins in every piggy bank")).toBeInTheDocument();
  });

  it("shows how many players are online, and in how many countries on the map", async () => {
    fakeApi({
      "GET /api/landing": {
        status: 200,
        body: sampleLandingStats({
          players_online: 4,
          countries: [
            { country: "PH", players_online: 2 },
            { country: "JP", players_online: 1 },
          ],
        }),
      },
    });

    renderApp("/");

    expect(await screen.findByRole("heading", { name: "4 players online" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "World map: 4 players online in 2 countries" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/never shows who they are/)).toBeInTheDocument();
  });

  it("tells visitors about Oinkcast and its developer, with a way in", async () => {
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "About Oinkcast" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Make an account" })).toHaveAttribute("href", "/signup");
    expect(screen.getByRole("link", { name: "I already have an account" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("heading", { name: "About the developer" })).toBeInTheDocument();
    expect(
      screen.getByText("I am still a student, please bear with me. Thank you so much! :>"),
    ).toBeInTheDocument();
  });
});

describe("PresenceHeartbeat", () => {
  it("says a logged-in player is online", async () => {
    const sentRequests = fakeApi({ "GET /api/me": { status: 200, body: sampleMe() } });

    renderApp("/");

    await waitFor(() => {
      expect(sentRequests.some((request) => request.path === PRESENCE_REQUEST_PATH)).toBe(true);
    });
  });

  it("stays quiet for visitors and for players who haven't finished the welcome step", async () => {
    const sentRequests = fakeApi({ "GET /api/me": { status: 200, body: sampleNewPlayer() } });

    renderApp("/welcome");

    await screen.findByRole("heading", { name: "Welcome to Oinkcast!" });
    expect(sentRequests.some((request) => request.path === PRESENCE_REQUEST_PATH)).toBe(false);
  });
});

import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe } from "../../test/sampleData";

const SERVER_TIME = "2026-11-20T12:00:00Z";

describe("Piggy bank and daily gift", () => {
  it("shows the balance and counts down to the next gift with the server's clock", async () => {
    fakeApi({
      "GET /api/me": {
        status: 200,
        body: sampleMe({
          balance: 1250,
          gift_ready: false,
          server_time: SERVER_TIME,
          next_gift_at: "2026-11-20T17:12:30Z",
        }),
      },
    });

    renderApp("/");

    const panel = await screen.findByRole("region", { name: "Piggy bank and daily gift" });
    expect(within(panel).getByText("1,250")).toBeInTheDocument();
    expect(within(panel).getByText("Next gift in 5h 12m")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: /Open gift/ })).not.toBeInTheDocument();
  });

  it("opens a ready gift and puts the coins in the piggy bank", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": { status: 200, body: sampleMe({ balance: 150, gift_ready: true, next_gift_at: null }) },
      "POST /api/piggybank/gift": {
        status: 200,
        body: {
          balance: 200,
          gift_ready: false,
          next_gift_at: "2026-11-21T12:00:00Z",
          daily_gift_coins: 50,
          server_time: SERVER_TIME,
          coins_added: 50,
        },
      },
    });
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Open gift (50 coins)" }));

    expect(await screen.findByText("+50 coins in your piggy bank!")).toBeInTheDocument();
    const panel = screen.getByRole("region", { name: "Piggy bank and daily gift" });
    expect(within(panel).getByText("200")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Open gift/ })).not.toBeInTheDocument();
    expect(sentRequests.filter((request) => request.path === "/api/piggybank/gift")).toHaveLength(1);
  });

  it("explains the problem when the gift isn't ready after all", async () => {
    fakeApi({
      "GET /api/me": { status: 200, body: sampleMe({ gift_ready: true, next_gift_at: null }) },
      "POST /api/piggybank/gift": {
        status: 400,
        body: { code: "gift_not_ready", message: "Your gift box isn't ready yet. Come back soon!" },
      },
    });
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Open gift (50 coins)" }));

    expect(await screen.findByText("Your gift box isn't ready yet. Come back soon!")).toBeInTheDocument();
  });

  it("shows a gentle message when the piggy bank is empty", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ balance: 0 }) } });

    renderApp("/");

    expect(
      await screen.findByText("Your piggy is empty. Come back tomorrow for your gift."),
    ).toBeInTheDocument();
  });

  it("blinks now and then while the piggy bank has coins", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ balance: 150 }) } });

    renderApp("/");

    const panel = await screen.findByRole("region", { name: "Piggy bank and daily gift" });
    expect(within(panel).getByTestId("blinking-piggy")).toBeInTheDocument();
  });

  it("stops blinking and looks sad when the piggy bank is empty", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ balance: 0 }) } });

    renderApp("/");

    const panel = await screen.findByRole("region", { name: "Piggy bank and daily gift" });
    expect(within(panel).queryByTestId("blinking-piggy")).not.toBeInTheDocument();
  });

  it("shows the balance in the top bar, and says when the gift is ready", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe({ balance: 75, gift_ready: true }) } });

    renderApp("/help");

    expect(
      await screen.findByRole("link", { name: "75 coins in your piggy bank. Your daily gift is ready." }),
    ).toHaveAttribute("href", "/");
  });
});

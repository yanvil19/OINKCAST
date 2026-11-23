import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { CoinHistoryEntry } from "../../api/piggyBank";
import { fakeApi, NOT_LOGGED_IN_ANSWER, type SentRequest } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe } from "../../test/sampleData";

const LOGGED_IN = { "GET /api/me": { status: 200, body: sampleMe({ username: "oinker", balance: 120 }) } };

function historyEntry(overrides: Partial<CoinHistoryEntry>): CoinHistoryEntry {
  return {
    id: 1,
    amount: 50,
    reason: "daily_gift",
    balance_after: 150,
    prediction: null,
    created_at: "2026-11-20T12:00:00Z",
    ...overrides,
  };
}

function historyPage(items: CoinHistoryEntry[], page: number, count: number) {
  return { status: 200, body: { items, count, page, page_size: 20, server_time: "2026-11-20T12:00:00Z" } };
}

const EMPTY_HISTORY = historyPage([], 1, 0);

/** A server where "oinker" is logged in until they log out, and can log in again. */
function fakeLoggedInServer() {
  let isLoggedIn = true;
  fakeApi({
    "GET /api/me": () =>
      isLoggedIn ? { status: 200, body: sampleMe({ username: "oinker" }) } : NOT_LOGGED_IN_ANSWER,
    "GET /api/piggybank/history": EMPTY_HISTORY,
    "DELETE /_allauth/browser/v1/auth/session": () => {
      isLoggedIn = false;
      return { status: 401, body: { status: 401, data: { flows: [] }, meta: { is_authenticated: false } } };
    },
    "POST /_allauth/browser/v1/auth/login": () => {
      isLoggedIn = true;
      return { status: 200, body: { status: 200, data: {}, meta: { is_authenticated: true } } };
    },
  });
}

describe("ProfilePage", () => {
  it("sends visitors to the login page", async () => {
    const { router } = renderApp("/profile");

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("lists the coin history with prediction words and signs", async () => {
    fakeApi({
      ...LOGGED_IN,
      "GET /api/piggybank/history": historyPage(
        [
          historyEntry({
            id: 2,
            amount: -30,
            reason: "pick",
            balance_after: 120,
            prediction: { id: 9, question: "Will it rain today?", room_id: 4, room_name: "Weather club" },
          }),
          historyEntry({ id: 1, amount: 50, reason: "daily_gift", balance_after: 150 }),
        ],
        1,
        2,
      ),
    });

    renderApp("/profile");

    expect(await screen.findByRole("heading", { name: "oinker", level: 1 })).toBeInTheDocument();
    const history = await screen.findByRole("list", { name: "Coin history" });
    const [pickLine, giftLine] = within(history).getAllByRole("listitem");
    if (pickLine === undefined || giftLine === undefined) {
      throw new Error("Expected two lines of coin history.");
    }
    expect(within(pickLine).getByText("Pick")).toBeInTheDocument();
    expect(within(pickLine).getByText(/Will it rain today\?/)).toBeInTheDocument();
    expect(within(pickLine).getByRole("link", { name: "Weather club" })).toHaveAttribute("href", "/rooms/4");
    expect(within(pickLine).getByText("-30")).toBeInTheDocument();
    expect(within(giftLine).getByText("Daily gift")).toBeInTheDocument();
    expect(within(giftLine).getByText("+50")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("loads older lines with Show more", async () => {
    fakeApi({
      ...LOGGED_IN,
      "GET /api/piggybank/history": (request: SentRequest) => {
        if (request.query.get("page") === "2") {
          return historyPage([historyEntry({ id: 1, reason: "welcome", amount: 100 })], 2, 21);
        }
        return historyPage([historyEntry({ id: 2 })], 1, 21);
      },
    });
    const { user } = renderApp("/profile");

    await user.click(await screen.findByRole("button", { name: "Show more" }));

    expect(await screen.findByText("Welcome coins")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("has a link back to the home page", async () => {
    fakeApi({ ...LOGGED_IN, "GET /api/piggybank/history": EMPTY_HISTORY });

    renderApp("/profile");

    expect(await screen.findByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });

  it("logs the player out and takes them to the login page", async () => {
    fakeLoggedInServer();
    const { user, router } = renderApp("/profile");

    await user.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(screen.queryByText(/oinker/)).not.toBeInTheDocument();
  });

  it("lets the player log straight back in after logging out", async () => {
    fakeLoggedInServer();
    const { user, router } = renderApp("/profile");
    await user.click(await screen.findByRole("button", { name: "Log out" }));

    await user.type(await screen.findByLabelText("Email"), "oinker@example.com");
    await user.type(screen.getByLabelText("Password"), "oink-oink-123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(await screen.findByRole("heading", { name: "Welcome back, oinker" })).toBeInTheDocument();
  });
});

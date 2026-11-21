import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, sampleNewPlayer, samplePage, sampleRoomDetail } from "../../test/sampleData";

const PENDING_INVITE_STORAGE_KEY = "oinkcast-pending-invite";

/** The room the invite code BUNNY-7KQ2MX opens, and its page. */
const JOINED_ROOM_ANSWERS: FakeAnswers = {
  "POST /api/rooms/join/BUNNY-7KQ2MX": { status: 200, body: sampleRoomDetail() },
  "GET /api/rooms/7": { status: 200, body: sampleRoomDetail() },
  "GET /api/rooms/7/members": { status: 200, body: samplePage([]) },
  "GET /api/rooms/7/predictions": { status: 200, body: samplePage([]) },
};

describe("JoinPage", () => {
  it("asks visitors to log in first, and remembers the invite", async () => {
    renderApp("/join/BUNNY-7KQ2MX");

    expect(await screen.findByRole("heading", { name: "You're invited!" })).toBeInTheDocument();
    const page = screen.getByRole("main");
    expect(within(page).getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(within(page).getByRole("link", { name: "Make an account" })).toHaveAttribute("href", "/signup");
    expect(window.localStorage.getItem(PENDING_INVITE_STORAGE_KEY)).toBe("BUNNY-7KQ2MX");
  });

  it("brings a player back to the invite after logging in", async () => {
    window.localStorage.setItem(PENDING_INVITE_STORAGE_KEY, "BUNNY-7KQ2MX");
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe() } });
    const { router } = renderApp("/login");

    expect(await screen.findByRole("heading", { name: "Join a room" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/join/BUNNY-7KQ2MX");
  });

  it("sends a new player to the welcome step first, and keeps the invite for after", async () => {
    fakeApi({ "GET /api/me": { status: 200, body: sampleNewPlayer() } });
    const { router } = renderApp("/join/BUNNY-7KQ2MX");

    await waitFor(() => expect(router.state.location.pathname).toBe("/welcome"));
    expect(window.localStorage.getItem(PENDING_INVITE_STORAGE_KEY)).toBe("BUNNY-7KQ2MX");
  });

  it("joins the room and opens it, forgetting the saved invite", async () => {
    window.localStorage.setItem(PENDING_INVITE_STORAGE_KEY, "BUNNY-7KQ2MX");
    fakeApi({ "GET /api/me": { status: 200, body: sampleMe() }, ...JOINED_ROOM_ANSWERS });
    const { user, router } = renderApp("/join/BUNNY-7KQ2MX");

    await user.click(await screen.findByRole("button", { name: "Join room" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Movie night" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/rooms/7");
    expect(window.localStorage.getItem(PENDING_INVITE_STORAGE_KEY)).toBeNull();
  });

  it("shows the server's message when the code doesn't work", async () => {
    fakeApi({
      "GET /api/me": { status: 200, body: sampleMe() },
      "POST /api/rooms/join/NOPE-123": {
        status: 400,
        body: {
          code: "invalid_invite_code",
          message: "That invite code doesn't work. Check it and try again.",
          details: {},
        },
      },
    });
    const { user } = renderApp("/join/NOPE-123");

    await user.click(await screen.findByRole("button", { name: "Join room" }));

    expect(
      await screen.findByText("That invite code doesn't work. Check it and try again."),
    ).toBeInTheDocument();
  });
});

describe("Have a room code? on the home page", () => {
  it("joins with a typed code and opens the room", async () => {
    const sentRequests = fakeApi({
      "GET /api/me": { status: 200, body: sampleMe() },
      ...JOINED_ROOM_ANSWERS,
    });
    const { user, router } = renderApp("/");

    await user.type(await screen.findByLabelText("Room code"), " BUNNY-7KQ2MX ");
    await user.click(screen.getByRole("button", { name: "Join" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Movie night" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/rooms/7");
    expect(sentRequests.some((request) => request.path === "/api/rooms/join/BUNNY-7KQ2MX")).toBe(true);
  });
});

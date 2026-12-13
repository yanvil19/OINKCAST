import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import {
  sampleMe,
  sampleMember,
  samplePage,
  samplePrediction,
  sampleRoomDetail,
} from "../../test/sampleData";

type RoomAnswers = {
  room?: RoomDetail;
  activePredictions?: Prediction[];
  pastPredictions?: Prediction[];
  extraAnswers?: FakeAnswers;
};

/** A logged-in player looking at room 7. */
function roomAnswers({
  room = sampleRoomDetail(),
  activePredictions = [],
  pastPredictions = [],
  extraAnswers = {},
}: RoomAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "GET /api/rooms/7": { status: 200, body: room },
    "GET /api/rooms/7/members": {
      status: 200,
      body: samplePage([
        sampleMember({ user: { id: 2, username: "sunny_lemon", avatar_url: null }, role: "owner" }),
        sampleMember({ user: { id: 1, username: "oinker", avatar_url: null }, role: "member" }),
      ]),
    },
    "GET /api/rooms/7/predictions": (request) => {
      if (request.query.get("state") === "past") {
        return { status: 200, body: samplePage(pastPredictions) };
      }
      return { status: 200, body: samplePage(activePredictions) };
    },
    ...extraAnswers,
  };
}

describe("RoomPage", () => {
  it("links back to the home page, where my rooms are", async () => {
    fakeApi(roomAnswers());

    renderApp("/rooms/7");

    expect(await screen.findByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });

  it("shows the room, its members and the live totals of each answer", async () => {
    fakeApi(roomAnswers({ activePredictions: [samplePrediction()] }));

    renderApp("/rooms/7");

    expect(await screen.findByRole("heading", { level: 1, name: "Movie night" })).toBeInTheDocument();
    const prediction = await screen.findByRole("article", { name: "Will the movie start on time?" });
    expect(within(prediction).getByText(/Starts in/)).toBeInTheDocument();
    // Posted at 11:00, locks at 13:00, and the server says it's 12:00: half the time is left.
    const timeBar = within(prediction).getByTestId("pick-time-bar");
    expect(parseFloat(timeBar.style.width)).toBeCloseTo(50, 0);
    // A member sees each answer as a choice to tap, with its totals in the same row.
    const answers = within(prediction)
      .getAllByRole("radio")
      .map((radio) => radio.closest("label") as HTMLElement);
    // 2 of the 3 players picked Yes, with 30 coins; 1 picked No, with 10.
    expect(within(answers[0] as HTMLElement).getByText("2 votes [67%]")).toBeInTheDocument();
    expect(within(answers[0] as HTMLElement).getByText("30 coins")).toBeInTheDocument();
    expect(within(answers[1] as HTMLElement).getByText("1 vote [33%]")).toBeInTheDocument();
    expect(within(answers[1] as HTMLElement).getByText("10 coins")).toBeInTheDocument();
    expect(within(prediction).queryByText(/Ratio/)).not.toBeInTheDocument();
    const members = screen.getByRole("list", { name: "Members" });
    expect(within(members).getByText("sunny_lemon")).toBeInTheDocument();
    expect(within(members).getByText("Owner")).toBeInTheDocument();
  });

  it("shows a locked prediction with the date it's refunded if nobody gives the result", async () => {
    fakeApi(
      roomAnswers({
        activePredictions: [samplePrediction({ is_locked: true, locks_at: "2026-11-20T11:30:00Z" })],
      }),
    );

    renderApp("/rooms/7");

    const prediction = await screen.findByRole("article", { name: "Will the movie start on time?" });
    expect(within(prediction).getByText("Waiting for result")).toBeInTheDocument();
    expect(within(prediction).queryByTestId("pick-time-bar")).not.toBeInTheDocument();
    expect(
      within(prediction).getByText(/Refunded automatically if there's no result by Nov 27, 2026/),
    ).toBeInTheDocument();
  });

  it("shows past results: my reward, a refund nobody called, and a cancelled prediction", async () => {
    fakeApi(
      roomAnswers({
        pastPredictions: [
          samplePrediction({
            id: 12,
            question: "Popcorn or nachos?",
            status: "resolved",
            resolved_at: "2026-11-19T20:00:00Z",
            correct_answer_id: 22,
            my_pick: { answer_id: 22, amount: 10, reward: 40 },
          }),
          samplePrediction({
            id: 13,
            question: "Will it rain?",
            status: "resolved",
            resolved_at: "2026-11-19T20:00:00Z",
            correct_answer_id: 22,
            answers: [
              { id: 21, text: "Yes", order: 0, total_coins: 30, picker_count: 2 },
              { id: 22, text: "No", order: 1, total_coins: 0, picker_count: 0 },
            ],
            total_coin_pool: 30,
            was_refunded: true,
            my_pick: { answer_id: 21, amount: 15, reward: 15 },
          }),
          samplePrediction({
            id: 14,
            question: "Sequel this year?",
            status: "cancelled",
            cancelled_at: "2026-11-19T20:00:00Z",
            cancel_reason: "mod",
            was_refunded: true,
          }),
        ],
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Past" }));

    const called = await screen.findByRole("article", { name: "Popcorn or nachos?" });
    expect(within(called).getByText("You called it! 40 coins went to your piggy bank.")).toBeInTheDocument();
    expect(within(called).getByText("Correct answer")).toBeInTheDocument();
    const nobodyCalled = screen.getByRole("article", { name: "Will it rain?" });
    expect(
      within(nobodyCalled).getByText("Nobody picked this one. Everyone got their coins back."),
    ).toBeInTheDocument();
    expect(within(nobodyCalled).getByText("Your 15 coins came back.")).toBeInTheDocument();
    const cancelled = screen.getByRole("article", { name: "Sequel this year?" });
    expect(
      within(cancelled).getByText("Cancelled by the room. Everyone got their coins back."),
    ).toBeInTheDocument();
  });

  it("switches to Past immediately and shows a skeleton until predictions arrive", async () => {
    let finishLoadingPast = () => {};
    const past = new Promise<void>((resolve) => {
      finishLoadingPast = resolve;
    });
    fakeApi(
      roomAnswers({
        room: sampleRoomDetail({ member_count: 5 }),
        extraAnswers: {
          "GET /api/rooms/7/predictions": async (request) => {
            if (request.query.get("state") === "past") {
              await past;
              return { status: 200, body: samplePage([]) };
            }
            return { status: 200, body: samplePage([samplePrediction()]) };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    await screen.findByRole("article", { name: "Will the movie start on time?" });
    const sections = screen.getByRole("group", { name: "Show" });
    expect(within(sections).getByRole("button", { name: "Predictions, 1 ongoing" })).toBeInTheDocument();
    expect(within(sections).getByRole("button", { name: "Members, 5" })).toBeInTheDocument();

    const pastButton = screen.getByRole("button", { name: "Past" });
    await user.click(pastButton);
    expect(pastButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Loading past predictions...")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Will the movie start on time?" })).not.toBeInTheDocument();

    finishLoadingPast();
    expect(await screen.findByText("No finished predictions yet.")).toBeInTheDocument();
  });

  it("searches the predictions by their question", async () => {
    // The movie prediction is newer, so it's the deck's top card before searching.
    const moviePrediction = samplePrediction({ id: 16, question: "Will the movie start on time?" });
    const snackPrediction = samplePrediction({ id: 15, question: "Which snack runs out first?" });
    const sentRequests = fakeApi(
      roomAnswers({
        extraAnswers: {
          // Like the server: only questions containing the search, in any letter case.
          "GET /api/rooms/7/predictions": (request) => {
            const search = (request.query.get("search") ?? "").toLowerCase();
            const matches = [moviePrediction, snackPrediction].filter((prediction) =>
              prediction.question.toLowerCase().includes(search),
            );
            return { status: 200, body: samplePage(matches) };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    expect(await screen.findByRole("article", { name: "Will the movie start on time?" })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search predictions"), "  SNACK ");

    await waitFor(() => {
      expect(
        screen.queryByRole("article", { name: "Will the movie start on time?" }),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByRole("article", { name: "Which snack runs out first?" })).toBeInTheDocument();
    const searches = sentRequests.filter((request) => request.query.get("search") !== null);
    expect(searches.at(-1)?.query.get("search")).toBe("SNACK");
    expect(searches.at(-1)?.query.get("state")).toBe("active");
  });

  it("says when no prediction matches the search", async () => {
    fakeApi(
      roomAnswers({
        extraAnswers: {
          "GET /api/rooms/7/predictions": (request) => {
            if (request.query.get("search") !== null) {
              return { status: 200, body: samplePage([]) };
            }
            return { status: 200, body: samplePage([samplePrediction()]) };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    await screen.findByRole("article", { name: "Will the movie start on time?" });

    await user.type(screen.getByLabelText("Search predictions"), "dragons");

    expect(await screen.findByText('No active predictions match "dragons".')).toBeInTheDocument();
  });

  it("gives the owner and mods the invite code and a link to copy", async () => {
    fakeApi(roomAnswers({ room: sampleRoomDetail({ my_role: "mod", invite_code: "BUNNY-7KQ2MX" }) }));
    const { user } = renderApp("/rooms/7");

    expect(await screen.findByText("BUNNY-7KQ2MX")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy invite link" }));

    expect(await screen.findByRole("button", { name: "Copied!" })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/join/BUNNY-7KQ2MX`);
  });

  it("lets a player join a public room they opened", async () => {
    let hasJoined = false;
    fakeApi(
      roomAnswers({
        extraAnswers: {
          "GET /api/rooms/7": () => ({
            status: 200,
            body: sampleRoomDetail({ visibility: "public", my_role: hasJoined ? "member" : null }),
          }),
          "POST /api/rooms/7/join": () => {
            hasJoined = true;
            return { status: 200, body: sampleRoomDetail({ visibility: "public", my_role: "member" }) };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Join room" }));

    expect(await screen.findByRole("button", { name: "Leave room" })).toBeInTheDocument();
  });

  it("says when a public room is full", async () => {
    fakeApi(roomAnswers({ room: sampleRoomDetail({ visibility: "public", my_role: null, is_full: true }) }));

    renderApp("/rooms/7");

    expect(await screen.findByText("Room is full.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join room" })).toBeDisabled();
  });

  it("leaves the room after confirming, and goes home", async () => {
    const sentRequests = fakeApi(
      roomAnswers({ extraAnswers: { "POST /api/rooms/7/leave": { status: 200, body: { ok: true } } } }),
    );
    const { user, router } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Leave room" }));
    const dialog = screen.getByRole("dialog", { name: "Leave Movie night?" });
    await user.click(within(dialog).getByRole("button", { name: "Leave room" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(sentRequests.some((request) => request.path === "/api/rooms/7/leave")).toBe(true);
  });

  it("says the room wasn't found for rooms that don't exist or are private", async () => {
    fakeApi({
      "GET /api/me": { status: 200, body: sampleMe() },
      "GET /api/rooms/99": {
        status: 404,
        body: { code: "room_not_found", message: "We couldn't find that room.", details: {} },
      },
    });

    renderApp("/rooms/99");

    expect(await screen.findByRole("heading", { name: "Oink? Room not found" })).toBeInTheDocument();
  });
});

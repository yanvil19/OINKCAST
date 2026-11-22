import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Prediction } from "../../api/predictions";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import {
  sampleMe,
  sampleMember,
  samplePage,
  samplePrediction,
  sampleRoomDetail,
} from "../../test/sampleData";

const FIRST = samplePrediction({ id: 31, question: "Will the movie start on time?" });
const SECOND = samplePrediction({ id: 32, question: "Which snack runs out first?" });
const THIRD = samplePrediction({ id: 33, question: "Who falls asleep first?" });

/** A member of room 7 with these active (and past) predictions. */
function deckAnswers(activePredictions: Prediction[], pastPredictions: Prediction[] = []): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "GET /api/rooms/7": { status: 200, body: sampleRoomDetail({ my_role: "member" }) },
    "GET /api/rooms/7/members": { status: 200, body: samplePage([sampleMember()]) },
    "GET /api/rooms/7/predictions": (request) => {
      if (request.query.get("state") === "past") {
        return { status: 200, body: samplePage(pastPredictions) };
      }
      return { status: 200, body: samplePage(activePredictions) };
    },
  };
}

/** A past prediction the room cancelled. */
function cancelledPrediction(id: number, question: string): Prediction {
  return samplePrediction({
    id,
    question,
    status: "cancelled",
    cancelled_at: "2026-11-19T20:00:00Z",
    cancel_reason: "mod",
    was_refunded: true,
  });
}

/** Drag the top card sideways by `distanceX` pixels with a finger, then let go. */
function dragTopCard(distanceX: number) {
  const card = screen.getByRole("group", { name: / of / });
  const startX = 200;
  fireEvent.pointerDown(card, { pointerId: 1, button: 0, clientX: startX, clientY: 300 });
  fireEvent.pointerMove(card, { pointerId: 1, clientX: startX + distanceX / 2, clientY: 302 });
  fireEvent.pointerMove(card, { pointerId: 1, clientX: startX + distanceX, clientY: 304 });
  fireEvent.pointerUp(card, { pointerId: 1, clientX: startX + distanceX, clientY: 304 });
}

describe("PredictionDeck", () => {
  it("shows one active prediction at a time, newest first", async () => {
    fakeApi(deckAnswers([FIRST, SECOND, THIRD]));

    renderApp("/rooms/7");

    expect(await screen.findByRole("article", { name: FIRST.question })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByRole("group", { name: "1 of 3" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous prediction" })).toBeDisabled();
  });

  it("goes through the deck with the buttons, and stops at the last card", async () => {
    fakeApi(deckAnswers([FIRST, SECOND, THIRD]));
    const { user } = renderApp("/rooms/7");
    await screen.findByRole("article", { name: FIRST.question });

    await user.click(screen.getByRole("button", { name: "Next prediction" }));
    expect(await screen.findByRole("article", { name: SECOND.question })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next prediction" }));
    expect(await screen.findByRole("article", { name: THIRD.question })).toBeInTheDocument();

    expect(screen.getByRole("group", { name: "3 of 3" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next prediction" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Previous prediction" }));
    expect(await screen.findByRole("article", { name: SECOND.question })).toBeInTheDocument();
  });

  it("shows the card before peeking out on the left and the next one on the right", async () => {
    fakeApi(deckAnswers([FIRST, SECOND, THIRD]));
    const { user } = renderApp("/rooms/7");
    await screen.findByRole("article", { name: FIRST.question });
    expect(screen.queryByTestId("previous-card-peek")).not.toBeInTheDocument();
    expect(screen.getByTestId("next-card-peek")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next prediction" }));
    await screen.findByRole("article", { name: SECOND.question });
    expect(screen.getByTestId("previous-card-peek")).toBeInTheDocument();
    expect(screen.getByTestId("next-card-peek")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next prediction" }));
    await screen.findByRole("article", { name: THIRD.question });
    expect(screen.getByTestId("previous-card-peek")).toBeInTheDocument();
    expect(screen.queryByTestId("next-card-peek")).not.toBeInTheDocument();
  });

  it("shows the card a drag brings underneath as soon as the drag starts", async () => {
    fakeApi(deckAnswers([FIRST, SECOND, THIRD]));
    renderApp("/rooms/7");
    await screen.findByRole("article", { name: FIRST.question });
    const deck = screen.getByRole("region", { name: "Active predictions" });
    const card = screen.getByRole("group", { name: "1 of 3" });

    fireEvent.pointerDown(card, { pointerId: 1, button: 0, clientX: 200, clientY: 300 });
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 185, clientY: 300 });
    expect(deck).toHaveAttribute("data-revealing", "next");
    expect(screen.getByTestId("next-card-underneath")).toHaveTextContent(SECOND.question);
    // Back to the right: there's no card before the first one.
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 215, clientY: 300 });
    expect(deck).not.toHaveAttribute("data-revealing");
    fireEvent.pointerMove(card, { pointerId: 1, clientX: 185, clientY: 300 });
    fireEvent.pointerUp(card, { pointerId: 1, clientX: 185, clientY: 300 });

    // A short drag springs back, then the card underneath hides again.
    await waitFor(() => expect(deck).not.toHaveAttribute("data-revealing"));
    expect(screen.getByRole("group", { name: "1 of 3" })).toBeInTheDocument();
  });

  it("swipes left for the next prediction and right for the one before", async () => {
    fakeApi(deckAnswers([FIRST, SECOND, THIRD]));
    renderApp("/rooms/7");
    await screen.findByRole("article", { name: FIRST.question });

    dragTopCard(-150);
    expect(await screen.findByRole("article", { name: SECOND.question })).toBeInTheDocument();
    dragTopCard(150);

    expect(await screen.findByRole("article", { name: FIRST.question })).toBeInTheDocument();
  });

  it("springs back after a short drag, or a drag past the first card", async () => {
    fakeApi(deckAnswers([FIRST, SECOND]));
    renderApp("/rooms/7");
    await screen.findByRole("article", { name: FIRST.question });

    dragTopCard(-40);
    dragTopCard(150);

    expect(screen.getByRole("article", { name: FIRST.question })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "1 of 2" })).toHaveStyle({
      transform: "translateX(0px) rotate(0deg)",
    });
  });

  it("still picks an answer with a tap on the top card", async () => {
    fakeApi(deckAnswers([FIRST, SECOND]));
    const { user } = renderApp("/rooms/7");
    const card = await screen.findByRole("article", { name: FIRST.question });

    await user.click(within(card).getByText("No"));

    expect(within(card).getByRole("radio", { name: "No" })).toBeChecked();
    expect(screen.getByRole("group", { name: "1 of 2" })).toBeInTheDocument();
  });

  it("loads the next page before the deck runs out", async () => {
    const sentRequests = fakeApi({
      ...deckAnswers([]),
      "GET /api/rooms/7/predictions": (request) => {
        if (request.query.get("page") === "2") {
          return { status: 200, body: samplePage([THIRD], { page: 2, page_size: 2, count: 3 }) };
        }
        return { status: 200, body: samplePage([FIRST, SECOND], { page_size: 2, count: 3 }) };
      },
    });
    const { user } = renderApp("/rooms/7");
    await screen.findByRole("article", { name: FIRST.question });
    expect(screen.getByRole("group", { name: "1 of 3" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next prediction" }));
    await screen.findByRole("article", { name: SECOND.question });
    await user.click(screen.getByRole("button", { name: "Next prediction" }));

    expect(await screen.findByRole("article", { name: THIRD.question })).toBeInTheDocument();
    expect(sentRequests.some((request) => request.query.get("page") === "2")).toBe(true);
  });

  it("keeps past predictions as a list", async () => {
    fakeApi(
      deckAnswers(
        [FIRST],
        [cancelledPrediction(41, "Popcorn or nachos?"), cancelledPrediction(42, "Will it rain?")],
      ),
    );
    const { user } = renderApp("/rooms/7");
    await screen.findByRole("article", { name: FIRST.question });

    await user.click(screen.getByRole("button", { name: "Past" }));

    expect(await screen.findByRole("article", { name: "Popcorn or nachos?" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Will it rain?" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next prediction" })).not.toBeInTheDocument();
  });
});

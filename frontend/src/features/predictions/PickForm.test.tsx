import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/me";
import type { Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, samplePage, samplePrediction, sampleRoomDetail } from "../../test/sampleData";

type Setup = {
  me?: Me;
  prediction?: Prediction;
  room?: RoomDetail;
  extraAnswers?: FakeAnswers;
};

/** Room 7 with one open prediction ("Will the movie start on time?", Yes 21 / No 22). */
function pickAnswers({
  me = sampleMe({ balance: 150, max_coins_per_pick: 50 }),
  prediction = samplePrediction(),
  room = sampleRoomDetail(),
  extraAnswers = {},
}: Setup = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: me },
    "GET /api/rooms/7": { status: 200, body: room },
    "GET /api/rooms/7/members": { status: 200, body: samplePage([]) },
    "GET /api/rooms/7/predictions": (request) => {
      if (request.query.get("state") === "past") {
        return { status: 200, body: samplePage([]) };
      }
      return { status: 200, body: samplePage([prediction]) };
    },
    ...extraAnswers,
  };
}

async function findPredictionCard() {
  return screen.findByRole("article", { name: "Will the movie start on time?" });
}

describe("PickForm", () => {
  it("picks an answer after confirming, then shows my pick and my new balance", async () => {
    const pickedPrediction = samplePrediction({
      answers: [
        { id: 21, text: "Yes", order: 0, total_coins: 30, picker_count: 2 },
        { id: 22, text: "No", order: 1, total_coins: 25, picker_count: 2 },
      ],
      total_coin_pool: 55,
      my_pick: { answer_id: 22, amount: 15, reward: null },
    });
    const sentRequests = fakeApi(
      pickAnswers({
        extraAnswers: {
          "POST /api/predictions/11/picks": {
            status: 200,
            body: { prediction: pickedPrediction, balance: 135 },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    await user.click(within(card).getByLabelText("No"));
    await user.click(within(card).getByRole("radio", { name: "Custom" }));
    await user.type(within(card).getByLabelText("Coins"), "15");
    await user.click(within(card).getByRole("button", { name: "Pick" }));
    const dialog = screen.getByRole("dialog", { name: "Confirm your pick" });
    expect(dialog).toHaveTextContent("Put 15 coins on No?");
    await user.click(within(dialog).getByRole("button", { name: "Confirm pick" }));

    expect(await within(card).findByText("Your pick")).toBeInTheDocument();
    expect(within(card).getByText(/You picked/)).toHaveTextContent("You picked No with 15 coins.");
    expect(screen.getByText("135")).toBeInTheDocument();
    const pick = sentRequests.find((request) => request.path === "/api/predictions/11/picks");
    expect(pick?.body).toEqual({ answer_id: 22, amount: 15 });
  });

  it("only offers what's left under the per-prediction limit, and adds to my answer", async () => {
    const sentRequests = fakeApi(
      pickAnswers({
        prediction: samplePrediction({ my_pick: { answer_id: 21, amount: 20, reward: null } }),
        extraAnswers: {
          "POST /api/predictions/11/picks": {
            status: 200,
            body: { prediction: samplePrediction(), balance: 120 },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    // 50 per prediction, 20 already in: 30 more.
    expect(within(card).getByText(/Up to 30 coins/)).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Use the most" }));
    expect(within(card).getByLabelText("Coins")).toHaveValue(30);
    await user.click(within(card).getByRole("button", { name: "Add coins" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Confirm pick" }));

    const pick = sentRequests.find((request) => request.path === "/api/predictions/11/picks");
    expect(pick?.body).toEqual({ answer_id: 21, amount: 30 });
  });

  it("chooses an answer by tapping it on the card", async () => {
    fakeApi(pickAnswers());
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    expect(within(card).getByText("Tap an answer above to pick it.")).toBeInTheDocument();
    await user.click(within(card).getByText("Yes"));

    expect(within(card).getByRole("radio", { name: "Yes" })).toBeChecked();
    expect(within(card).getByRole("radio", { name: "No" })).not.toBeChecked();
    expect(within(card).getByText(/Your answer:/)).toHaveTextContent("Your answer: Yes");
  });

  it("asks for an answer when Pick is pressed without one", async () => {
    const sentRequests = fakeApi(pickAnswers());
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    await user.click(within(card).getByRole("radio", { name: "Custom" }));
    await user.type(within(card).getByLabelText("Coins"), "10");
    await user.click(within(card).getByRole("button", { name: "Pick" }));

    expect(within(card).getByText("Tap an answer above first.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sentRequests.some((request) => request.path === "/api/predictions/11/picks")).toBe(false);
  });

  it("picks a quick amount, offering only amounts within my limit", async () => {
    const sentRequests = fakeApi(
      pickAnswers({
        me: sampleMe({ balance: 300, max_coins_per_pick: 1_000 }),
        extraAnswers: {
          "POST /api/predictions/11/picks": {
            status: 200,
            body: { prediction: samplePrediction(), balance: 50 },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    // 5,000 is over the per-prediction limit; 1,000 is more than my 300 coins.
    expect(within(card).queryByRole("radio", { name: "5,000 coins" })).not.toBeInTheDocument();
    expect(within(card).getByRole("radio", { name: "1,000 coins" })).toBeDisabled();
    await user.click(within(card).getByText("Yes"));
    await user.click(within(card).getByRole("radio", { name: "250 coins" }));
    await user.click(within(card).getByRole("button", { name: "Pick" }));
    const dialog = screen.getByRole("dialog", { name: "Confirm your pick" });
    expect(dialog).toHaveTextContent("Put 250 coins on Yes?");
    await user.click(within(dialog).getByRole("button", { name: "Confirm pick" }));

    await waitFor(() => {
      const pick = sentRequests.find((request) => request.path === "/api/predictions/11/picks");
      expect(pick?.body).toEqual({ answer_id: 21, amount: 250 });
    });
  });

  it("asks how many coins when Pick is pressed without an amount", async () => {
    fakeApi(pickAnswers());
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    await user.click(within(card).getByText("Yes"));
    await user.click(within(card).getByRole("button", { name: "Pick" }));

    expect(within(card).getByText("Choose how many coins first.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the other answers out of reach after the first pick", async () => {
    fakeApi(
      pickAnswers({ prediction: samplePrediction({ my_pick: { answer_id: 21, amount: 20, reward: null } }) }),
    );

    renderApp("/rooms/7");

    const card = await findPredictionCard();
    expect(within(card).getByRole("radio", { name: "Yes" })).toBeChecked();
    expect(within(card).getByRole("radio", { name: "No" })).toBeDisabled();
  });

  it("says when the piggy bank is empty", async () => {
    fakeApi(pickAnswers({ me: sampleMe({ balance: 0 }) }));

    renderApp("/rooms/7");

    const card = await findPredictionCard();
    expect(
      within(card).getByText("Your piggy is empty. Come back tomorrow for your gift."),
    ).toBeInTheDocument();
    expect(within(card).queryByLabelText("Coins")).not.toBeInTheDocument();
    expect(within(card).queryByRole("radio")).not.toBeInTheDocument();
  });

  it("shows the server's message when the pick is too late", async () => {
    fakeApi(
      pickAnswers({
        extraAnswers: {
          "POST /api/predictions/11/picks": {
            status: 409,
            body: { code: "prediction_locked", message: "Too late! This prediction is locked.", details: {} },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    await user.click(within(card).getByLabelText("Yes"));
    await user.click(within(card).getByRole("radio", { name: "Custom" }));
    await user.type(within(card).getByLabelText("Coins"), "10");
    await user.click(within(card).getByRole("button", { name: "Pick" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Confirm pick" }));

    expect(await within(card).findByText("Too late! This prediction is locked.")).toBeInTheDocument();
  });

  it("isn't offered to visitors of a public room who haven't joined", async () => {
    fakeApi(pickAnswers({ room: sampleRoomDetail({ visibility: "public", my_role: null }) }));

    renderApp("/rooms/7");

    const card = await findPredictionCard();
    expect(within(card).queryByLabelText("Coins")).not.toBeInTheDocument();
    expect(within(card).queryByRole("radio")).not.toBeInTheDocument();
  });
});

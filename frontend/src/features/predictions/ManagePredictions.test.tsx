import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, samplePage, samplePrediction, sampleRoomDetail } from "../../test/sampleData";

type Setup = {
  room?: RoomDetail;
  activePredictions?: () => Prediction[];
  pastPredictions?: () => Prediction[];
  extraAnswers?: FakeAnswers;
};

/** Room 7, where I'm a mod by default, with its active and past predictions. */
function roomAnswers({
  room = sampleRoomDetail({ my_role: "mod" }),
  activePredictions = () => [samplePrediction()],
  pastPredictions = () => [],
  extraAnswers = {},
}: Setup = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "GET /api/rooms/7": { status: 200, body: room },
    "GET /api/rooms/7/members": { status: 200, body: samplePage([]) },
    "GET /api/rooms/7/predictions": (request) => {
      if (request.query.get("state") === "past") {
        return { status: 200, body: samplePage(pastPredictions()) };
      }
      return { status: 200, body: samplePage(activePredictions()) };
    },
    ...extraAnswers,
  };
}

async function findPredictionCard() {
  return screen.findByRole("article", { name: "Will the movie start on time?" });
}

describe("Creating predictions", () => {
  it("posts a question with its answers, timer and result rules", async () => {
    let isPosted = false;
    const newPrediction = samplePrediction({ id: 12, question: "Who wins the quiz?" });
    const sentRequests = fakeApi(
      roomAnswers({
        activePredictions: () => {
          if (isPosted) {
            return [newPrediction];
          }
          return [];
        },
        extraAnswers: {
          "POST /api/rooms/7/predictions": () => {
            isPosted = true;
            return { status: 200, body: newPrediction };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    await user.type(screen.getByLabelText("Question"), "Who wins the quiz?");
    await user.type(screen.getByLabelText("Answer 1"), "Team Oink");
    await user.type(screen.getByLabelText("Answer 2"), "Team Moo");
    await user.click(screen.getByRole("button", { name: "Add answer" }));
    await user.type(screen.getByLabelText("Answer 3"), "A tie");
    await user.clear(screen.getByLabelText("How long"));
    await user.type(screen.getByLabelText("How long"), "2");
    await user.click(screen.getByRole("button", { name: "Hours" }));
    await user.type(screen.getByLabelText("Result rules (optional)"), "The quiz host's score sheet decides.");
    await user.click(screen.getByRole("button", { name: "Post prediction" }));

    expect(await screen.findByRole("article", { name: "Who wins the quiz?" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Question")).not.toBeInTheDocument();
    const create = sentRequests.find(
      (request) => request.path === "/api/rooms/7/predictions" && request.method === "POST",
    );
    expect(create?.body).toEqual({
      question: "Who wins the quiz?",
      answers: ["Team Oink", "Team Moo", "A tie"],
      rules: "The quiz host's score sheet decides.",
      timer_seconds: 7_200,
    });
  });

  it("removes an answer, but always keeps two", async () => {
    fakeApi(roomAnswers());
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    expect(screen.queryByRole("button", { name: /Remove answer/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add answer" }));
    await user.type(screen.getByLabelText("Answer 3"), "Maybe");
    await user.click(screen.getByRole("button", { name: "Remove answer 1" }));

    expect(screen.getByLabelText("Answer 2")).toHaveValue("Maybe");
    expect(screen.queryByLabelText("Answer 3")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove answer/ })).not.toBeInTheDocument();
  });

  it("explains the timer limits instead of sending a timer that's too long", async () => {
    const sentRequests = fakeApi(roomAnswers());
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    await user.type(screen.getByLabelText("Question"), "Snow this winter?");
    await user.type(screen.getByLabelText("Answer 1"), "Yes");
    await user.type(screen.getByLabelText("Answer 2"), "No");
    await user.clear(screen.getByLabelText("How long"));
    await user.type(screen.getByLabelText("How long"), "30");
    await user.click(screen.getByRole("button", { name: "Days" }));
    await user.click(screen.getByRole("button", { name: "Post prediction" }));

    expect(screen.getByText("Picks can stay open from 30 seconds to 7 days.")).toBeInTheDocument();
    expect(sentRequests.some((request) => request.method === "POST")).toBe(false);
  });

  it("is only offered to the owner and mods", async () => {
    fakeApi(roomAnswers({ room: sampleRoomDetail({ my_role: "member" }) }));

    renderApp("/rooms/7");

    const card = await findPredictionCard();
    expect(screen.queryByRole("button", { name: "New prediction" })).not.toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Give the result" })).not.toBeInTheDocument();
  });
});

describe("Mod tools", () => {
  it("locks a prediction early", async () => {
    const sentRequests = fakeApi(
      roomAnswers({
        extraAnswers: {
          "POST /api/predictions/11/lock": {
            status: 200,
            body: samplePrediction({ is_locked: true, locks_at: "2026-11-20T12:00:00Z" }),
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    await user.click(within(card).getByRole("button", { name: "Lock now" }));
    await user.click(
      within(screen.getByRole("dialog", { name: "Lock now?" })).getByRole("button", { name: "Lock now" }),
    );

    expect(await within(card).findByText("Locked")).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Lock now" })).not.toBeInTheDocument();
    expect(sentRequests.some((request) => request.path === "/api/predictions/11/lock")).toBe(true);
  });

  it("gives the result, which moves the prediction to the past list", async () => {
    let isResolved = false;
    const resolvedPrediction = samplePrediction({ status: "resolved", correct_answer_id: 22 });
    const sentRequests = fakeApi(
      roomAnswers({
        activePredictions: () => {
          if (isResolved) {
            return [];
          }
          return [samplePrediction()];
        },
        pastPredictions: () => [resolvedPrediction],
        extraAnswers: {
          "POST /api/predictions/11/resolve": () => {
            isResolved = true;
            return { status: 200, body: resolvedPrediction };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    await user.click(within(card).getByRole("button", { name: "Give the result" }));
    const dialog = screen.getByRole("dialog", { name: "Give the result" });
    expect(within(dialog).getByRole("button", { name: "Confirm result" })).toBeDisabled();
    await user.click(within(dialog).getByLabelText("No"));
    await user.click(within(dialog).getByRole("button", { name: "Confirm result" }));

    expect(await screen.findByText("No predictions right now. Check back soon!")).toBeInTheDocument();
    const resolve = sentRequests.find((request) => request.path === "/api/predictions/11/resolve");
    expect(resolve?.body).toEqual({ correct_answer_id: 22 });
    await user.click(screen.getByRole("button", { name: "Past" }));
    const pastCard = await findPredictionCard();
    expect(within(pastCard).getByText("Correct answer")).toBeInTheDocument();
  });

  it("cancels a prediction after asking", async () => {
    let isCancelled = false;
    fakeApi(
      roomAnswers({
        activePredictions: () => {
          if (isCancelled) {
            return [];
          }
          return [samplePrediction()];
        },
        extraAnswers: {
          "POST /api/predictions/11/cancel": () => {
            isCancelled = true;
            return {
              status: 200,
              body: samplePrediction({ status: "cancelled", cancel_reason: "mod", was_refunded: true }),
            };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    await user.click(within(card).getByRole("button", { name: "Cancel prediction" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this prediction?" });
    expect(dialog).toHaveTextContent("Everyone gets their coins back.");
    await user.click(within(dialog).getByRole("button", { name: "Cancel prediction" }));

    expect(await screen.findByText("No predictions right now. Check back soon!")).toBeInTheDocument();
  });

  it("shows the server's message when someone else already gave the result", async () => {
    fakeApi(
      roomAnswers({
        extraAnswers: {
          "POST /api/predictions/11/cancel": {
            status: 409,
            body: {
              code: "prediction_already_finished",
              message: "This prediction already has a result or was cancelled.",
              details: {},
            },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");
    const card = await findPredictionCard();

    await user.click(within(card).getByRole("button", { name: "Cancel prediction" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this prediction?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel prediction" }));

    expect(
      await within(dialog).findByText("This prediction already has a result or was cancelled."),
    ).toBeInTheDocument();
  });
});

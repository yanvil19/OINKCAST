import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import {
  sampleMe,
  samplePage,
  samplePrediction,
  sampleRoomDetail,
  sampleSiteConfig,
} from "../../test/sampleData";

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

/** The timer choices of the new prediction form. The pick form has its own "Custom" (coins). */
function timerChoices() {
  return within(screen.getByRole("group", { name: "Picks close in" }));
}

describe("Creating predictions", () => {
  it("posts a question with its answers, a custom timer and result rules", async () => {
    let isPosted = false;
    const newPrediction = samplePrediction({ id: 12, question: "Who wins the quiz?" });
    let finishPosting = () => {};
    const posting = new Promise<void>((resolve) => {
      finishPosting = resolve;
    });
    const sentRequests = fakeApi(
      roomAnswers({
        activePredictions: () => {
          if (isPosted) {
            return [newPrediction];
          }
          return [];
        },
        extraAnswers: {
          "POST /api/rooms/7/predictions": async () => {
            await posting;
            return { status: 200, body: newPrediction };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    const form = screen.getByRole("dialog", { name: "New prediction" });
    await user.type(screen.getByLabelText("Question"), "Who wins the quiz?");
    await user.type(screen.getByLabelText("Answer 1"), "Team Oink");
    await user.type(screen.getByLabelText("Answer 2"), "Team Moo");
    await user.click(screen.getByRole("button", { name: "Add answer" }));
    await user.type(screen.getByLabelText("Answer 3"), "A tie");
    await user.click(timerChoices().getByRole("radio", { name: "Custom" }));
    await user.clear(screen.getByLabelText("How long"));
    await user.type(screen.getByLabelText("How long"), "2");
    await user.click(screen.getByRole("button", { name: "Hours" }));
    // Pasted, not typed key by key: a long sentence typed one key at a time makes this test slow.
    await user.click(screen.getByLabelText("Result rules (optional)"));
    await user.paste("The quiz host's score sheet decides.");
    await user.click(screen.getByRole("button", { name: "Start Prediction!" }));

    await within(form).findByRole("progressbar");
    const loading = screen.getByRole("dialog", { name: "New prediction" });
    expect(loading).toBe(form);
    expect(within(loading).getByRole("status")).toHaveTextContent("Generating...");
    expect(within(loading).getByRole("progressbar")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(loading).toBeInTheDocument();
    isPosted = true;
    finishPosting();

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

  it("flags duplicate answers during input and clears the warning when they differ", async () => {
    fakeApi(roomAnswers());
    const { user } = renderApp("/rooms/7");
    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    const firstAnswer = screen.getByLabelText("Answer 1");
    const secondAnswer = screen.getByLabelText("Answer 2");
    const start = screen.getByRole("button", { name: "Start Prediction!" });

    await user.type(firstAnswer, "Team Oink");
    await user.type(secondAnswer, " team oink ");
    expect(screen.getByText("Each answer must be different.")).toBeInTheDocument();
    expect(firstAnswer).toHaveAttribute("aria-invalid", "true");
    expect(secondAnswer).toHaveAttribute("aria-invalid", "true");
    expect(start).toBeDisabled();

    await user.type(secondAnswer, "again");
    expect(screen.queryByText("Each answer must be different.")).not.toBeInTheDocument();
    expect(start).toBeEnabled();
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

  it("opens in a dialog that a click outside doesn't close, but Close does", async () => {
    fakeApi(roomAnswers());
    const { user } = renderApp("/rooms/7");
    const newPredictionButton = await screen.findByRole("button", { name: "New prediction" });

    await user.click(newPredictionButton);
    const dialog = screen.getByRole("dialog", { name: "New prediction" });
    await user.type(within(dialog).getByLabelText("Question"), "Who wins?");
    // The dimmed background around the dialog.
    await user.click(dialog.parentElement as HTMLElement);
    expect(screen.getByRole("dialog", { name: "New prediction" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Question")).toHaveValue("Who wins?");
    await user.click(within(dialog).getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog", { name: "New prediction" })).not.toBeInTheDocument();
    expect(newPredictionButton).toHaveFocus();
  });

  it("starts at 10 minutes and shows the custom fields only after Custom", async () => {
    fakeApi(roomAnswers());
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));

    expect(screen.getByRole("radio", { name: "10 minutes" })).toBeChecked();
    expect(screen.queryByLabelText("How long")).not.toBeInTheDocument();
    await user.click(timerChoices().getByRole("radio", { name: "Custom" }));
    expect(screen.getByLabelText("How long")).toHaveValue(10);
    expect(screen.getByText("From 30 seconds to 7 days.")).toBeInTheDocument();
  });

  it("posts with a quick timer", async () => {
    const sentRequests = fakeApi(
      roomAnswers({
        extraAnswers: {
          "POST /api/rooms/7/predictions": { status: 200, body: samplePrediction({ id: 12 }) },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    await user.type(screen.getByLabelText("Question"), "Popcorn gone by the trailer?");
    await user.type(screen.getByLabelText("Answer 1"), "Yes");
    await user.type(screen.getByLabelText("Answer 2"), "No");
    await user.click(screen.getByRole("radio", { name: "30 minutes" }));
    await user.click(screen.getByRole("button", { name: "Start Prediction!" }));

    await waitFor(() => {
      const create = sentRequests.find(
        (request) => request.path === "/api/rooms/7/predictions" && request.method === "POST",
      );
      expect(create?.body).toMatchObject({ timer_seconds: 1_800 });
    });
  });

  it("only offers quick timers inside the timer limits", async () => {
    fakeApi(
      roomAnswers({
        extraAnswers: {
          "GET /api/config": {
            status: 200,
            body: sampleSiteConfig({
              limits: {
                ...sampleSiteConfig().limits,
                prediction_timer_min_seconds: 300,
                prediction_timer_max_seconds: 1_800,
              },
            }),
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));

    expect(screen.getByRole("radio", { name: "10 minutes" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "30 minutes" })).toBeInTheDocument();
    expect(timerChoices().getByRole("radio", { name: "Custom" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "1 minute" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "2 minutes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "60 minutes" })).not.toBeInTheDocument();
  });

  it("explains the timer limits instead of sending a timer that's too long", async () => {
    const sentRequests = fakeApi(roomAnswers());
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    await user.type(screen.getByLabelText("Question"), "Snow this winter?");
    await user.type(screen.getByLabelText("Answer 1"), "Yes");
    await user.type(screen.getByLabelText("Answer 2"), "No");
    await user.click(timerChoices().getByRole("radio", { name: "Custom" }));
    await user.clear(screen.getByLabelText("How long"));
    await user.type(screen.getByLabelText("How long"), "30");
    await user.click(screen.getByRole("button", { name: "Days" }));
    await user.click(screen.getByRole("button", { name: "Start Prediction!" }));

    expect(screen.getByText("Picks can stay open from 30 seconds to 7 days.")).toBeInTheDocument();
    const createRequests = sentRequests.filter(
      (request) => request.path === "/api/rooms/7/predictions" && request.method === "POST",
    );
    expect(createRequests).toHaveLength(0);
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

    expect(within(card).queryByRole("button", { name: "Give the result" })).not.toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Start Now" }));
    await user.click(
      within(screen.getByRole("dialog", { name: "Start Now?" })).getByRole("button", { name: "Start Now" }),
    );

    expect(await within(card).findByText("Waiting for result")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Give the result" })).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Start Now" })).not.toBeInTheDocument();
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
          return [samplePrediction({ is_locked: true })];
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

describe("Ongoing dots", () => {
  it("shows the dots while picks are open and while the result is still to come", async () => {
    fakeApi(
      roomAnswers({
        activePredictions: () => [
          samplePrediction(),
          samplePrediction({ id: 12, question: "Who brings snacks?", is_locked: true }),
        ],
      }),
    );

    const { user } = renderApp("/rooms/7");

    const openCard = await findPredictionCard();
    expect(within(openCard).getByTestId("ongoing-dots")).toBeInTheDocument();
    // Active predictions are a deck: the locked one is the next card.
    await user.click(screen.getByRole("button", { name: "Next prediction" }));
    const lockedCard = await screen.findByRole("article", { name: "Who brings snacks?" });
    expect(within(lockedCard).getByTestId("ongoing-dots")).toBeInTheDocument();
  });

  it("has no dots once the prediction has a result", async () => {
    fakeApi(
      roomAnswers({
        activePredictions: () => [
          samplePrediction({
            status: "resolved",
            correct_answer_id: 21,
            resolved_at: "2026-11-20T14:00:00Z",
          }),
        ],
      }),
    );

    renderApp("/rooms/7");

    const card = await findPredictionCard();
    expect(within(card).queryByTestId("ongoing-dots")).not.toBeInTheDocument();
  });
});

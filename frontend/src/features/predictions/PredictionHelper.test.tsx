import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/me";
import type { SiteConfig } from "../../api/siteConfig";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, samplePage, sampleRoomDetail, sampleSiteConfig } from "../../test/sampleData";

type Setup = {
  me?: Me;
  siteConfig?: SiteConfig;
  extraAnswers?: FakeAnswers;
};

/** Room 7, where I'm a mod, with no predictions yet. */
function helperAnswers({
  me = sampleMe(),
  siteConfig = sampleSiteConfig({ ai_features_enabled: true }),
  extraAnswers = {},
}: Setup = {}) {
  return {
    "GET /api/me": { status: 200, body: me },
    "GET /api/config": { status: 200, body: siteConfig },
    "GET /api/rooms/7": { status: 200, body: sampleRoomDetail({ my_role: "mod" }) },
    "GET /api/rooms/7/members": { status: 200, body: samplePage([]) },
    "GET /api/rooms/7/predictions": { status: 200, body: samplePage([]) },
    ...extraAnswers,
  };
}

describe("PredictionHelper", () => {
  it("fills the form with the AI's suggestion, and counts down the helps left", async () => {
    const sentRequests = fakeApi(
      helperAnswers({
        me: sampleMe({ ai_helper_uses_left: 3 }),
        extraAnswers: {
          "POST /api/ai/prediction-helper": {
            status: 200,
            body: {
              question: "Will it rain at the picnic on Saturday?",
              answers: ["Yes", "No", "Only a drizzle"],
              rules: "We check the weather app at noon.",
              uses_left: 2,
            },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    await user.click(screen.getByRole("button", { name: "Help me write this" }));
    expect(screen.getByText(/3 AI helps left today\./)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Your idea"), "rain at the picnic{Enter}");

    expect(await screen.findByText(/Piggy wrote a draft below/)).toBeInTheDocument();
    expect(screen.getByLabelText("Question")).toHaveValue("Will it rain at the picnic on Saturday?");
    expect(screen.getByLabelText("Answer 3")).toHaveValue("Only a drizzle");
    expect(screen.getByLabelText("Result rules (optional)")).toHaveValue("We check the weather app at noon.");
    const helperRequest = sentRequests.find((request) => request.path === "/api/ai/prediction-helper");
    expect(helperRequest?.body).toEqual({ room_id: 7, idea: "rain at the picnic" });
    await user.click(screen.getByRole("button", { name: "Help me write this" }));
    expect(screen.getByText(/2 AI helps left today\./)).toBeInTheDocument();
  });

  it("shows the server's message when the AI can't help", async () => {
    fakeApi(
      helperAnswers({
        extraAnswers: {
          "POST /api/ai/prediction-helper": {
            status: 503,
            body: {
              code: "ai_unavailable",
              message: "Piggy's helper isn't answering right now. You can still write it by hand!",
              details: {},
            },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    await user.click(screen.getByRole("button", { name: "Help me write this" }));
    await user.type(screen.getByLabelText("Your idea"), "who wins the quiz");
    await user.click(screen.getByRole("button", { name: "Write it for me" }));

    expect(
      await screen.findByText("Piggy's helper isn't answering right now. You can still write it by hand!"),
    ).toBeInTheDocument();
  });

  it("can't be asked once today's helps are used up", async () => {
    fakeApi(helperAnswers({ me: sampleMe({ ai_helper_uses_left: 0 }) }));
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));
    await user.click(screen.getByRole("button", { name: "Help me write this" }));
    await user.type(screen.getByLabelText("Your idea"), "who wins the quiz");

    expect(screen.getByText(/You've used all your AI helps for today\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Write it for me" })).toBeDisabled();
  });

  it("isn't offered while AI is switched off", async () => {
    fakeApi(helperAnswers({ siteConfig: sampleSiteConfig({ ai_features_enabled: false }) }));
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "New prediction" }));

    expect(screen.getByLabelText("Question")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Help me write this" })).not.toBeInTheDocument();
  });
});

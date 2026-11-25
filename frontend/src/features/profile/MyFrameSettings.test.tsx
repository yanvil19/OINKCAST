import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/me";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleDesign, sampleDrawingKit, sampleMe, sampleOwnDesign, samplePage } from "../../test/sampleData";

function profileAnswers(me: Partial<Me> = {}, extraAnswers: FakeAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe(me) },
    "GET /api/piggybank/history": { status: 200, body: samplePage([]) },
    "GET /api/me/drawing-kit": { status: 200, body: sampleDrawingKit() },
    ...extraAnswers,
  };
}

describe("MyFrameSettings", () => {
  it("invites players without a frame to draw one", async () => {
    fakeApi(profileAnswers());
    renderApp("/profile");

    expect(await screen.findByRole("heading", { name: "Pixel frame" })).toBeInTheDocument();
    expect(screen.getByText(/Draw one to replace the default piggy/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Design a frame" })).toBeInTheDocument();
  });

  it("saves a frame and shows it on the profile", async () => {
    let me = sampleMe();
    fakeApi(
      profileAnswers(
        {},
        {
          "GET /api/me": () => ({ status: 200, body: me }),
          "PUT /api/me/frame": () => {
            me = sampleMe({ frame: sampleDesign(), my_frame_design: sampleOwnDesign() });
            return { status: 200, body: sampleOwnDesign() };
          },
        },
      ),
    );
    const { user } = renderApp("/profile");

    await user.click(await screen.findByRole("button", { name: "Design a frame" }));
    await user.click(await screen.findByRole("button", { name: "Heart" }));
    await user.click(screen.getByRole("button", { name: "Save frame" }));

    expect(await screen.findByText("Frame saved.")).toBeInTheDocument();
    expect(screen.getByText(/Players see this frame next to your name/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit frame" })).toBeInTheDocument();
  });

  it("says that a frame waits for an admin while players see the default piggy", async () => {
    fakeApi(profileAnswers({ my_frame_design: sampleOwnDesign({ status: "pending_review" }) }));
    renderApp("/profile");

    expect(
      await screen.findByText(
        "An Oinkcast admin will take a quick look at this frame first. Until then, players see the default piggy.",
      ),
    ).toBeInTheDocument();
  });

  it("says that players keep seeing the last frame when the new one was rejected", async () => {
    fakeApi(
      profileAnswers({
        frame: sampleDesign(),
        my_frame_design: sampleOwnDesign({ status: "rejected" }),
      }),
    );
    renderApp("/profile");

    expect(
      await screen.findByText(
        "This frame wasn't approved, so players see your last frame. Try a different design.",
      ),
    ).toBeInTheDocument();
  });

  it("shows the server's message when a frame is refused", async () => {
    fakeApi(
      profileAnswers(
        {},
        {
          "PUT /api/me/frame": {
            status: 400,
            body: { code: "invalid_design", message: "You don't have that frame size.", details: {} },
          },
        },
      ),
    );
    const { user } = renderApp("/profile");

    await user.click(await screen.findByRole("button", { name: "Design a frame" }));
    await user.click(await screen.findByRole("button", { name: "Heart" }));
    await user.click(screen.getByRole("button", { name: "Save frame" }));

    expect(await screen.findByText("You don't have that frame size.")).toBeInTheDocument();
  });
});

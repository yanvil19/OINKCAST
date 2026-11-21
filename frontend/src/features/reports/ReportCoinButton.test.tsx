import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { RoomDetail } from "../../api/rooms";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, samplePage, sampleRoomDetail } from "../../test/sampleData";

const COIN_SIZE = 6;
const PIXEL_COUNT = COIN_SIZE * COIN_SIZE;
const MINT_COIN = { size: COIN_SIZE, pixels: Array.from({ length: PIXEL_COUNT }, () => "#D0E8C5") };

const roomWithOwnCoin = sampleRoomDetail({ coin: MINT_COIN });

/** I'm a member of room 7 ("Movie night"), which has its own coin. */
function reportAnswers(room: RoomDetail = roomWithOwnCoin, extraAnswers: FakeAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "GET /api/rooms/7": { status: 200, body: room },
    "GET /api/rooms/7/members": { status: 200, body: samplePage([]) },
    "GET /api/rooms/7/predictions": { status: 200, body: samplePage([]) },
    ...extraAnswers,
  };
}

describe("ReportCoinButton", () => {
  it("sends the reason and details, then says thanks", async () => {
    const sentRequests = fakeApi(
      reportAnswers(roomWithOwnCoin, {
        "POST /api/rooms/7/coin/report": { status: 200, body: { ok: true } },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Report coin" }));
    const dialog = screen.getByRole("dialog", { name: "Report this coin" });
    expect(within(dialog).getByRole("button", { name: "Send report" })).toBeDisabled();
    await user.click(within(dialog).getByLabelText("It's hateful"));
    await user.type(within(dialog).getByLabelText("More details (optional)"), "Looks like a mean symbol");
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));

    expect(await screen.findByRole("dialog", { name: "Thanks for telling us" })).toBeInTheDocument();
    const report = sentRequests.find((request) => request.path === "/api/rooms/7/coin/report");
    expect(report?.body).toEqual({ reason: "hateful", details: "Looks like a mean symbol" });
  });

  it("says thanks again when I already reported this coin", async () => {
    fakeApi(
      reportAnswers(roomWithOwnCoin, {
        "POST /api/rooms/7/coin/report": {
          status: 409,
          body: {
            code: "already_reported",
            message: "You already reported this. Thanks, an admin will take a look!",
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Report coin" }));
    await user.click(screen.getByLabelText("Something else"));
    await user.click(screen.getByRole("button", { name: "Send report" }));

    expect(await screen.findByRole("dialog", { name: "Thanks for telling us" })).toBeInTheDocument();
  });

  it("shows the server's message when the room went back to the default coin", async () => {
    fakeApi(
      reportAnswers(roomWithOwnCoin, {
        "POST /api/rooms/7/coin/report": {
          status: 400,
          body: {
            code: "nothing_to_report",
            message: "This room uses the default coin, so there's nothing to report.",
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Report coin" }));
    await user.click(screen.getByLabelText("It's inappropriate"));
    await user.click(screen.getByRole("button", { name: "Send report" }));

    expect(
      await screen.findByText("This room uses the default coin, so there's nothing to report."),
    ).toBeInTheDocument();
  });

  it("is hidden for the default coin", async () => {
    fakeApi(reportAnswers(sampleRoomDetail({ coin: null })));

    renderApp("/rooms/7");

    expect(await screen.findByRole("heading", { name: "Movie night" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Report coin" })).not.toBeInTheDocument();
  });

  it("is hidden for the room's owner", async () => {
    fakeApi(reportAnswers(sampleRoomDetail({ coin: MINT_COIN, my_role: "owner" })));

    renderApp("/rooms/7");

    expect(await screen.findByRole("heading", { name: "Movie night" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Report coin" })).not.toBeInTheDocument();
  });
});

import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { AdminReport, FlaggedContentItem, PendingCoinDesign } from "../../api/adminModeration";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { samplePage, samplePrediction, sampleReadyAdmin, sampleRoomDetail } from "../../test/sampleData";

const COIN_SIZE = 6;
const MINT_PIXELS = Array.from({ length: COIN_SIZE * COIN_SIZE }, () => "#D0E8C5");
const OFFICE_LEAGUE = { id: 2, name: "Office league", visibility: "public" as const, is_deleted: false };
const SUNNY = { id: 10, username: "sunny_lemon", avatar_url: null };

const openReport: AdminReport = {
  id: 4,
  room: OFFICE_LEAGUE,
  reporter: { id: 3, username: "test_player", avatar_url: null },
  reason: "inappropriate",
  details: "The pixels spell a rude word.",
  status: "open",
  created_at: "2026-11-22T06:00:00Z",
  reviewed_at: null,
  coin_design_id: 9,
  coin_status: "approved",
  coin_pixels: MINT_PIXELS,
};

const pendingCoin: PendingCoinDesign = {
  id: 11,
  room: OFFICE_LEAGUE,
  size: COIN_SIZE,
  pixels: MINT_PIXELS,
  ai_flag_reason: null,
  updated_at: "2026-11-22T06:00:00Z",
};

const flaggedPrediction: FlaggedContentItem = {
  id: 6,
  kind: "prediction",
  author: SUNNY,
  room: OFFICE_LEAGUE,
  prediction_id: 31,
  text: "Who is the worst at their job?",
  reason: "ai_unavailable",
  status: "open",
  created_at: "2026-11-22T06:00:00Z",
  reviewed_at: null,
};

function moderationAnswers(extraAnswers: FakeAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleReadyAdmin() },
    "GET /api/admin/reports": { status: 200, body: samplePage([openReport]) },
    "GET /api/admin/coin-designs/pending": { status: 200, body: samplePage([pendingCoin]) },
    "GET /api/admin/flagged-content": { status: 200, body: samplePage([flaggedPrediction]) },
    ...extraAnswers,
  };
}

describe("ModerationPage", () => {
  it("rejects a reported coin", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({ "POST /api/admin/coin-designs/9/reject": { status: 200, body: { ok: true } } }),
    );
    const { user } = renderApp("/admin/moderation");

    const reports = await screen.findByRole("list", { name: "Reports" });
    expect(reports).toHaveTextContent("Inappropriate: The pixels spell a rude word.");
    await user.click(within(reports).getByRole("button", { name: "Reject coin" }));

    expect(
      await screen.findByText("Coin rejected. The room shows the default coin now."),
    ).toBeInTheDocument();
    expect(sentRequests.some((request) => request.path === "/api/admin/coin-designs/9/reject")).toBe(true);
  });

  it("closes a report as nothing wrong", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({ "POST /api/admin/reports/4/resolve": { status: 200, body: { ok: true } } }),
    );
    const { user } = renderApp("/admin/moderation");

    await user.click(await screen.findByRole("button", { name: "Nothing wrong" }));

    expect(await screen.findByText("Report closed.")).toBeInTheDocument();
    const resolution = sentRequests.find((request) => request.path === "/api/admin/reports/4/resolve");
    expect(resolution?.body).toEqual({ status: "dismissed" });
  });

  it("approves a coin waiting for review", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({ "POST /api/admin/coin-designs/11/approve": { status: 200, body: { ok: true } } }),
    );
    const { user } = renderApp("/admin/moderation?queue=coins");

    expect(
      await screen.findByText("The AI didn't check this coin (it was off or unavailable)."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(await screen.findByText("Office league's coin is approved.")).toBeInTheDocument();
    expect(sentRequests.some((request) => request.path === "/api/admin/coin-designs/11/approve")).toBe(true);
  });

  it("removes a flagged prediction with a reason", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({ "POST /api/admin/predictions/31/remove": { status: 200, body: { ok: true } } }),
    );
    const { user } = renderApp("/admin/moderation?queue=text");

    expect(await screen.findByText("Who is the worst at their job?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove prediction" }));
    const dialog = screen.getByRole("dialog", { name: "Remove this prediction?" });
    await user.type(within(dialog).getByLabelText("Reason (saved in the audit log)"), "Mean to a coworker");
    await user.click(within(dialog).getByRole("button", { name: "Remove prediction" }));

    expect(await screen.findByText("Prediction removed.")).toBeInTheDocument();
    const removal = sentRequests.find((request) => request.path === "/api/admin/predictions/31/remove");
    expect(removal?.body).toEqual({ reason: "Mean to a coworker" });
  });

  it("finds a room by number and deletes it once its name is typed", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({
        "GET /api/rooms/7": { status: 200, body: sampleRoomDetail({ my_role: null, viewer_is_admin: true }) },
        "GET /api/rooms/7/predictions": { status: 200, body: samplePage([samplePrediction()]) },
        "POST /api/admin/rooms/7/delete": { status: 200, body: { ok: true } },
      }),
    );
    const { user } = renderApp("/admin/moderation?queue=rooms");

    await user.type(await screen.findByLabelText("Room number"), "7");
    await user.click(screen.getByRole("button", { name: "Find room" }));
    expect(await screen.findByRole("link", { name: "Movie night" })).toHaveAttribute("href", "/rooms/7");
    await user.click(screen.getByRole("button", { name: "Delete room" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Movie night?" });
    await user.type(within(dialog).getByLabelText("Reason (saved in the audit log)"), "Spam room");
    await user.type(within(dialog).getByLabelText("Type Movie night to confirm"), "Movie night");
    await user.click(within(dialog).getByRole("button", { name: "Delete room" }));

    expect(await screen.findByText("Movie night is deleted.")).toBeInTheDocument();
    const deletion = sentRequests.find((request) => request.path === "/api/admin/rooms/7/delete");
    expect(deletion?.body).toEqual({ reason: "Spam room" });
  });

  it("is in the admin menu", async () => {
    fakeApi(moderationAnswers());

    renderApp("/admin/moderation");

    const adminMenu = await screen.findByRole("navigation", { name: "Admin menu" });
    expect(within(adminMenu).getByRole("link", { name: "Moderation" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type {
  AdminReport,
  FlaggedContentItem,
  PendingCoinDesign,
  PendingFrame,
} from "../../api/adminModeration";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import {
  sampleDesign,
  samplePage,
  samplePrediction,
  sampleReadyAdmin,
  sampleRoomDetail,
} from "../../test/sampleData";

const MINT_DESIGN = sampleDesign("#D0E8C5");
const PEACH_DESIGN = sampleDesign("#FDDBBB");
const MINT_PIXELS = MINT_DESIGN.pixels;
const PEACH_PIXELS = PEACH_DESIGN.pixels;
const OFFICE_LEAGUE = { id: 2, name: "Office league", visibility: "public" as const, is_deleted: false };
const SUNNY = { id: 10, username: "sunny_lemon", avatar_url: null };

const openReport: AdminReport = {
  id: 4,
  target: "coin_design",
  room: OFFICE_LEAGUE,
  reported_user: null,
  reporter: { id: 3, username: "test_player", avatar_url: null },
  reason: "inappropriate",
  details: "The pixels spell a rude word.",
  status: "open",
  created_at: "2026-11-22T06:00:00Z",
  reviewed_at: null,
  design_id: 9,
  reported_design: MINT_DESIGN,
  design_state: "shown",
  current_design: MINT_DESIGN,
  needs_admin_review: false,
};

// The owner drew another coin before an admin looked at the report.
const reportOfReplacedCoin: AdminReport = {
  ...openReport,
  design_state: "replaced",
  current_design: PEACH_DESIGN,
};

// sunny_lemon's frame, seen in Office league.
const frameReport: AdminReport = {
  ...openReport,
  id: 5,
  target: "profile_frame",
  reported_user: SUNNY,
  design_id: 12,
};

const pendingCoin: PendingCoinDesign = {
  ...MINT_DESIGN,
  id: 11,
  room: OFFICE_LEAGUE,
  ai_flag_reason: null,
  needs_admin_review: false,
  updated_at: "2026-11-22T06:00:00Z",
};

const pendingFrame: PendingFrame = {
  ...MINT_DESIGN,
  id: 12,
  user: SUNNY,
  ai_flag_reason: null,
  needs_admin_review: false,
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
    "GET /api/admin/frames/pending": { status: 200, body: samplePage([pendingFrame]) },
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
    await user.click(within(reports).getByRole("button", { name: "Reject reported coin" }));

    expect(
      await screen.findByText(/Coin rejected\. The room shows the default coin now/),
    ).toBeInTheDocument();
    const rejection = sentRequests.find((request) => request.path === "/api/admin/coin-designs/9/reject");
    expect(rejection?.body).toEqual({ pixels: MINT_PIXELS });
  });

  it("rejects the coin that was reported, even after the owner replaced it", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({
        "GET /api/admin/reports": { status: 200, body: samplePage([reportOfReplacedCoin]) },
        "POST /api/admin/coin-designs/9/reject": { status: 200, body: { ok: true } },
      }),
    );
    const { user } = renderApp("/admin/moderation");

    const reports = await screen.findByRole("list", { name: "Reports" });
    expect(within(reports).getByText("The owner replaced this coin.")).toBeInTheDocument();
    expect(within(reports).getByText("In the room now")).toBeInTheDocument();
    await user.click(within(reports).getByRole("button", { name: "Reject reported coin" }));

    expect(
      await screen.findByText("Coin rejected. The room's new coins wait for an admin."),
    ).toBeInTheDocument();
    const rejection = sentRequests.find((request) => request.path === "/api/admin/coin-designs/9/reject");
    expect(rejection?.body).toEqual({ pixels: MINT_PIXELS });
  });

  it("can reject the coin the room shows now instead", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({
        "GET /api/admin/reports": { status: 200, body: samplePage([reportOfReplacedCoin]) },
        "POST /api/admin/coin-designs/9/reject": { status: 200, body: { ok: true } },
      }),
    );
    const { user } = renderApp("/admin/moderation");

    await user.click(await screen.findByRole("button", { name: "Reject coin in the room now" }));

    expect(
      await screen.findByText(/Coin rejected\. The room shows the default coin now/),
    ).toBeInTheDocument();
    const rejection = sentRequests.find((request) => request.path === "/api/admin/coin-designs/9/reject");
    expect(rejection?.body).toEqual({ pixels: PEACH_PIXELS });
  });

  it("offers no second rejection once the room's new coins wait for an admin", async () => {
    const handledCoin: AdminReport = {
      ...reportOfReplacedCoin,
      current_design: null,
      needs_admin_review: true,
    };
    fakeApi(
      moderationAnswers({ "GET /api/admin/reports": { status: 200, body: samplePage([handledCoin]) } }),
    );
    renderApp("/admin/moderation");

    const reports = await screen.findByRole("list", { name: "Reports" });

    expect(within(reports).queryByRole("button", { name: /Reject/ })).not.toBeInTheDocument();
    expect(
      within(reports).getByText(
        "An admin rejected a coin of this room before, so its new coins always wait for an admin.",
      ),
    ).toBeInTheDocument();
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
    const approval = sentRequests.find((request) => request.path === "/api/admin/coin-designs/11/approve");
    expect(approval?.body).toEqual({ pixels: MINT_PIXELS });
  });

  it("shows the new design when the owner changed the coin before it was approved", async () => {
    let waitingPixels = MINT_PIXELS;
    const sentRequests = fakeApi(
      moderationAnswers({
        "GET /api/admin/coin-designs/pending": () => ({
          status: 200,
          body: samplePage([{ ...pendingCoin, pixels: waitingPixels }]),
        }),
        "POST /api/admin/coin-designs/11/approve": () => {
          waitingPixels = PEACH_PIXELS;
          return {
            status: 409,
            body: {
              code: "design_changed",
              message: "The owner changed this design. Look at the new one first.",
            },
          };
        },
      }),
    );
    const { user } = renderApp("/admin/moderation?queue=coins");

    await user.click(await screen.findByRole("button", { name: "Approve" }));
    expect(
      await screen.findByText("The owner changed this design. Look at the new one first."),
    ).toBeInTheDocument();
    await waitFor(() => {
      const refreshes = sentRequests.filter((request) => request.path === "/api/admin/coin-designs/pending");
      expect(refreshes.length).toBeGreaterThan(1);
    });
    await user.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => {
      const approvals = sentRequests.filter(
        (request) => request.path === "/api/admin/coin-designs/11/approve",
      );
      expect(approvals.map((approval) => approval.body)).toEqual([
        { pixels: MINT_PIXELS },
        { pixels: PEACH_PIXELS },
      ]);
    });
  });

  it("says when a coin waits because an admin rejected one of this room before", async () => {
    const coinAfterRejection = { ...pendingCoin, needs_admin_review: true };
    fakeApi(
      moderationAnswers({
        "GET /api/admin/coin-designs/pending": { status: 200, body: samplePage([coinAfterRejection]) },
      }),
    );
    renderApp("/admin/moderation?queue=coins");

    expect(await screen.findByText(/An admin rejected a coin of this room before/)).toBeInTheDocument();
  });

  it("shows whose frame was reported and where it was seen, and rejects it", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({
        "GET /api/admin/reports": { status: 200, body: samplePage([frameReport]) },
        "POST /api/admin/frames/12/reject": { status: 200, body: { ok: true } },
      }),
    );
    const { user } = renderApp("/admin/moderation");

    const reports = await screen.findByRole("list", { name: "Reports" });
    expect(within(reports).getByRole("link", { name: "sunny_lemon" })).toHaveAttribute(
      "href",
      "/admin/users/10",
    );
    expect(reports).toHaveTextContent("Seen in Office league");
    await user.click(within(reports).getByRole("button", { name: "Reject reported frame" }));

    expect(
      await screen.findByText(/Frame rejected\. The player has the default frame now/),
    ).toBeInTheDocument();
    const rejection = sentRequests.find((request) => request.path === "/api/admin/frames/12/reject");
    expect(rejection?.body).toEqual({ pixels: MINT_PIXELS });
  });

  it("doesn't offer to delete the room a frame was seen in", async () => {
    fakeApi(
      moderationAnswers({ "GET /api/admin/reports": { status: 200, body: samplePage([frameReport]) } }),
    );
    renderApp("/admin/moderation");

    const reports = await screen.findByRole("list", { name: "Reports" });

    expect(within(reports).getByRole("button", { name: "Mark handled" })).toBeInTheDocument();
    expect(within(reports).queryByRole("button", { name: "Delete room" })).not.toBeInTheDocument();
  });

  it("says when a reported frame is gone with its account", async () => {
    const reportOfDeletedPlayer: AdminReport = {
      ...frameReport,
      reported_user: { id: 10, username: "deleted_10", avatar_url: null },
      design_id: null,
      reported_design: null,
      design_state: null,
      current_design: null,
    };
    fakeApi(
      moderationAnswers({
        "GET /api/admin/reports": { status: 200, body: samplePage([reportOfDeletedPlayer]) },
      }),
    );
    renderApp("/admin/moderation");

    expect(await screen.findByText("The account is deleted, so its frame is gone.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reject/ })).not.toBeInTheDocument();
  });

  it("approves a frame waiting for review", async () => {
    const sentRequests = fakeApi(
      moderationAnswers({ "POST /api/admin/frames/12/approve": { status: 200, body: { ok: true } } }),
    );
    const { user } = renderApp("/admin/moderation?queue=frames");

    expect(await screen.findByRole("link", { name: "sunny_lemon" })).toHaveAttribute(
      "href",
      "/admin/users/10",
    );
    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(await screen.findByText("sunny_lemon's frame is approved.")).toBeInTheDocument();
    const approval = sentRequests.find((request) => request.path === "/api/admin/frames/12/approve");
    expect(approval?.body).toEqual({ pixels: MINT_PIXELS });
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

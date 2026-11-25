import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Member, RoomDetail } from "../../api/rooms";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleDesign, sampleMe, sampleMember, samplePage, sampleRoomDetail } from "../../test/sampleData";

const me = sampleMe();
const myMembership = sampleMember({
  user: { id: me.id, username: me.username, avatar_url: null },
  frame: sampleDesign(),
});
const sunny = sampleMember({ frame: sampleDesign() });

/** I'm in room 7 with sunny_lemon, who drew their own frame. */
function roomAnswers(
  members: Member[] = [myMembership, sunny],
  extraAnswers: FakeAnswers = {},
  room: RoomDetail = sampleRoomDetail(),
): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: me },
    "GET /api/rooms/7": { status: 200, body: room },
    "GET /api/rooms/7/members": { status: 200, body: samplePage(members) },
    "GET /api/rooms/7/predictions": { status: 200, body: samplePage([]) },
    ...extraAnswers,
  };
}

describe("MemberFrame", () => {
  it("shows a member's frame bigger and reports it", async () => {
    const sentRequests = fakeApi(
      roomAnswers(undefined, {
        "POST /api/rooms/7/members/2/frame/report": { status: 200, body: { ok: true } },
      }),
    );
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Look at sunny_lemon's frame" }));
    const dialog = screen.getByRole("dialog", { name: "sunny_lemon's frame" });
    await user.click(within(dialog).getByRole("button", { name: "Report frame" }));
    const reportDialog = screen.getByRole("dialog", { name: "Report this frame" });
    await user.click(within(reportDialog).getByLabelText("It's inappropriate"));
    await user.click(within(reportDialog).getByRole("button", { name: "Send report" }));

    expect(await screen.findByRole("dialog", { name: "Thanks for telling us" })).toHaveTextContent(
      "An Oinkcast admin will take a look at sunny_lemon's frame.",
    );
    const report = sentRequests.find((request) => request.path === "/api/rooms/7/members/2/frame/report");
    expect(report?.body).toEqual({ reason: "inappropriate", details: "" });
  });

  it("has nothing to open or report for the default frame", async () => {
    fakeApi(roomAnswers([myMembership, sampleMember({ frame: null })]));

    renderApp("/rooms/7");

    expect(await screen.findByText("sunny_lemon")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Look at sunny_lemon's frame" })).not.toBeInTheDocument();
  });

  it("doesn't let me report my own frame", async () => {
    fakeApi(roomAnswers());
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Look at oinker's frame" }));

    const dialog = screen.getByRole("dialog", { name: "oinker's frame" });
    expect(within(dialog).queryByRole("button", { name: "Report frame" })).not.toBeInTheDocument();
  });

  it("leaves reporting out for admins, who have the moderation queue", async () => {
    const roomSeenByAdmin = sampleRoomDetail({ my_role: null, viewer_is_admin: true });
    fakeApi(roomAnswers([sunny], {}, roomSeenByAdmin));
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("button", { name: "Look at sunny_lemon's frame" }));

    const dialog = screen.getByRole("dialog", { name: "sunny_lemon's frame" });
    expect(within(dialog).queryByRole("button", { name: "Report frame" })).not.toBeInTheDocument();
  });
});

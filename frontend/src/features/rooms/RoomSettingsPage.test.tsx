import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Member, RoomDetail } from "../../api/rooms";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import {
  sampleDesign,
  sampleDrawingKit,
  sampleMe,
  sampleMember,
  sampleOwnDesign,
  samplePage,
  sampleRoomDetail,
} from "../../test/sampleData";

const ownedRoom = sampleRoomDetail({ my_role: "owner", invite_code: "CLOUD-XF8QDM" });

const owner = sampleMember({ user: { id: 1, username: "oinker", avatar_url: null }, role: "owner" });
const sunny = sampleMember({ user: { id: 2, username: "sunny_lemon", avatar_url: null }, role: "member" });

type Setup = {
  room?: RoomDetail;
  members?: () => Member[];
  extraAnswers?: FakeAnswers;
};

/** I own room 7 ("Movie night", private, 10 people) with sunny_lemon as a member. */
function settingsAnswers({
  room = ownedRoom,
  members = () => [owner, sunny],
  extraAnswers = {},
}: Setup = {}) {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "GET /api/rooms/7": { status: 200, body: room },
    "GET /api/rooms/7/members": () => ({ status: 200, body: samplePage(members()) }),
    "GET /api/rooms/7/predictions": { status: 200, body: samplePage([]) },
    "GET /api/me/drawing-kit": { status: 200, body: sampleDrawingKit() },
    ...extraAnswers,
  };
}

describe("RoomSettingsPage", () => {
  it("is linked from the room page for the owner", async () => {
    fakeApi(settingsAnswers());
    const { user } = renderApp("/rooms/7");

    await user.click(await screen.findByRole("link", { name: "Room settings" }));

    expect(await screen.findByRole("heading", { name: "Room details" })).toBeInTheDocument();
  });

  it("only sends the details that changed", async () => {
    const sentRequests = fakeApi(
      settingsAnswers({
        extraAnswers: {
          "PATCH /api/rooms/7": {
            status: 200,
            body: { ...ownedRoom, name: "Movie club", member_limit: 12 },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7/settings");
    const nameField = await screen.findByLabelText("Room name");

    await user.clear(nameField);
    await user.type(nameField, "Movie club");
    await user.clear(screen.getByLabelText("Member limit"));
    await user.type(screen.getByLabelText("Member limit"), "12");
    await user.click(screen.getByRole("button", { name: "Save details" }));

    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Movie club" })).toBeInTheDocument();
    const change = sentRequests.find((request) => request.method === "PATCH");
    expect(change?.body).toEqual({ name: "Movie club", member_limit: 12 });
  });

  it("shows the server's message for a member limit below the member count", async () => {
    fakeApi(
      settingsAnswers({
        extraAnswers: {
          "PATCH /api/rooms/7": {
            status: 400,
            body: {
              code: "invalid_member_limit",
              message: "The member limit can't be lower than the number of members.",
              details: { member_count: 4 },
            },
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7/settings");

    await user.clear(await screen.findByLabelText("Member limit"));
    await user.type(screen.getByLabelText("Member limit"), "3");
    await user.click(screen.getByRole("button", { name: "Save details" }));

    expect(
      await screen.findByText("The member limit can't be lower than the number of members."),
    ).toBeInTheDocument();
  });

  it("makes a new invite code after warning that the old link stops working", async () => {
    fakeApi(
      settingsAnswers({
        extraAnswers: {
          "POST /api/rooms/7/invite-code": { status: 200, body: { invite_code: "PIGGY-NEW123" } },
        },
      }),
    );
    const { user } = renderApp("/rooms/7/settings");

    await user.click(await screen.findByRole("button", { name: "Make a new invite code" }));
    const dialog = screen.getByRole("dialog", { name: "Make a new invite code?" });
    expect(dialog).toHaveTextContent("The old link will stop working.");
    await user.click(within(dialog).getByRole("button", { name: "Make a new code" }));

    expect(await screen.findByText("PIGGY-NEW123")).toBeInTheDocument();
    expect(screen.queryByText("CLOUD-XF8QDM")).not.toBeInTheDocument();
  });

  it("makes a member a mod", async () => {
    let members = [owner, sunny];
    const sentRequests = fakeApi(
      settingsAnswers({
        members: () => members,
        extraAnswers: {
          "POST /api/rooms/7/mods/2": () => {
            members = [owner, { ...sunny, role: "mod" }];
            return { status: 200, body: members[1] };
          },
        },
      }),
    );
    const { user } = renderApp("/rooms/7/settings");

    await user.click(await screen.findByRole("button", { name: "Make sunny_lemon a mod" }));

    expect(await screen.findByRole("button", { name: "Remove sunny_lemon as mod" })).toBeInTheDocument();
    expect(
      sentRequests.some((request) => request.method === "POST" && request.path === "/api/rooms/7/mods/2"),
    ).toBe(true);
  });

  it("says when the newest coin is waiting for an admin, and saves a new one", async () => {
    const sentRequests = fakeApi(
      settingsAnswers({
        room: { ...ownedRoom, my_coin_design: sampleOwnDesign({ status: "pending_review" }) },
        extraAnswers: {
          "PUT /api/rooms/7/coin": { status: 200, body: sampleOwnDesign({ status: "approved" }) },
        },
      }),
    );
    const { user } = renderApp("/rooms/7/settings");

    expect(
      await screen.findByText(/An Oinkcast admin will take a quick look at this coin first/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit coin" }));
    await user.click(await screen.findByRole("button", { name: "Save coin" }));

    await waitFor(() => {
      expect(
        sentRequests.some((request) => request.method === "PUT" && request.path === "/api/rooms/7/coin"),
      ).toBe(true);
    });
    expect(await screen.findByText("Coin saved.")).toBeInTheDocument();
  });

  it("says the room keeps its last coin when an edit was rejected", async () => {
    fakeApi(
      settingsAnswers({
        room: { ...ownedRoom, coin: sampleDesign(), my_coin_design: sampleOwnDesign({ status: "rejected" }) },
      }),
    );
    renderApp("/rooms/7/settings");

    expect(
      await screen.findByText(
        "This coin wasn't approved, so the room keeps its last coin. Try a different design.",
      ),
    ).toBeInTheDocument();
  });

  it("says the room uses the default coin when it never had an approved one", async () => {
    fakeApi(
      settingsAnswers({
        room: { ...ownedRoom, coin: null, my_coin_design: sampleOwnDesign({ status: "rejected" }) },
      }),
    );
    renderApp("/rooms/7/settings");

    expect(
      await screen.findByText(
        "This coin wasn't approved, so the room uses the default coin. Try a different design.",
      ),
    ).toBeInTheDocument();
  });

  it("deletes the room once its name is typed, then goes home", async () => {
    fakeApi(
      settingsAnswers({ extraAnswers: { "DELETE /api/rooms/7": { status: 200, body: { ok: true } } } }),
    );
    const { user } = renderApp("/rooms/7/settings");

    await user.click(await screen.findByRole("button", { name: "Delete room" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Movie night?" });
    const confirmButton = within(dialog).getByRole("button", { name: "Delete room" });
    expect(confirmButton).toBeDisabled();
    await user.type(within(dialog).getByLabelText("Room name"), "Movie night");
    await user.click(confirmButton);

    expect(await screen.findByText("This room was closed.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome back, oinker" })).toBeInTheDocument();
  });

  it("tells members and mods that only the owner changes settings", async () => {
    fakeApi(settingsAnswers({ room: sampleRoomDetail({ my_role: "mod" }) }));

    renderApp("/rooms/7/settings");

    expect(
      await screen.findByRole("heading", { name: "Only the owner can change this room" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete room" })).not.toBeInTheDocument();
  });
});

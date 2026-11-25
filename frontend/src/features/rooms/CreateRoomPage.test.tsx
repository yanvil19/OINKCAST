import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import {
  SAMPLE_MINT,
  sampleDrawingKit,
  sampleMe,
  sampleOwnDesign,
  samplePage,
  sampleRoomCard,
  sampleRoomDetail,
} from "../../test/sampleData";

const DRAWING_KIT = sampleDrawingKit();

/** A player making room 7 ("Movie night"), with the designer's palette and one template. */
function createRoomAnswers(extraAnswers: FakeAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "POST /api/rooms": { status: 200, body: sampleRoomDetail({ my_role: "owner" }) },
    "GET /api/me/drawing-kit": { status: 200, body: DRAWING_KIT },
    "GET /api/rooms/7": { status: 200, body: sampleRoomDetail({ my_role: "owner" }) },
    "GET /api/rooms/7/members": { status: 200, body: samplePage([]) },
    "GET /api/rooms/7/predictions": { status: 200, body: samplePage([]) },
    ...extraAnswers,
  };
}

describe("CreateRoomPage", () => {
  it("makes a room with its name, visibility and member limit, then asks for a coin", async () => {
    const sentRequests = fakeApi(createRoomAnswers());
    const { user } = renderApp("/rooms/new");

    await user.type(await screen.findByLabelText("Room name"), "Movie night");
    await user.click(screen.getByLabelText(/Public/));
    await user.clear(screen.getByLabelText("Member limit"));
    await user.type(screen.getByLabelText("Member limit"), "12");
    await user.click(screen.getByRole("button", { name: "Next: design the coin" }));

    expect(await screen.findByRole("heading", { name: "Design your coin" })).toBeInTheDocument();
    const creation = sentRequests.find(
      (request) => request.method === "POST" && request.path === "/api/rooms",
    );
    expect(creation?.body).toEqual({ name: "Movie night", visibility: "public", member_limit: 12 });
  });

  it("shows the server's message when I already own the most rooms", async () => {
    fakeApi(
      createRoomAnswers({
        "POST /api/rooms": {
          status: 409,
          body: { code: "too_many_rooms", message: "You already own the most rooms allowed.", details: {} },
        },
      }),
    );
    const { user } = renderApp("/rooms/new");

    await user.type(await screen.findByLabelText("Room name"), "One too many");
    await user.click(screen.getByRole("button", { name: "Next: design the coin" }));

    expect(await screen.findByText("You already own the most rooms allowed.")).toBeInTheDocument();
  });

  it("saves a coin drawn from a template and opens the room", async () => {
    const sentRequests = fakeApi(
      createRoomAnswers({
        "PUT /api/rooms/7/coin": { status: 200, body: sampleOwnDesign({ status: "approved" }) },
      }),
    );
    const { user, router } = renderApp("/rooms/new");
    await user.type(await screen.findByLabelText("Room name"), "Movie night");
    await user.click(screen.getByRole("button", { name: "Next: design the coin" }));

    await user.click(await screen.findByRole("button", { name: "Heart" }));
    await user.click(screen.getByRole("button", { name: "Mint" }));
    await user.click(screen.getByRole("button", { name: "Row 8, column 8: see-through" }));
    await user.click(screen.getByRole("button", { name: "Save coin" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/rooms/7"));
    const coinSave = sentRequests.find((request) => request.method === "PUT");
    const expectedPixels = [...(DRAWING_KIT.templates[0]?.pixels ?? [])];
    expectedPixels[63] = SAMPLE_MINT;
    expect(coinSave?.body).toEqual({ size: 8, pixels: expectedPixels });
  });

  it("says when a coin waits for an admin, and links to the room", async () => {
    fakeApi(
      createRoomAnswers({
        "PUT /api/rooms/7/coin": { status: 200, body: sampleOwnDesign({ status: "pending_review" }) },
      }),
    );
    const { user } = renderApp("/rooms/new");
    await user.type(await screen.findByLabelText("Room name"), "Movie night");
    await user.click(screen.getByRole("button", { name: "Next: design the coin" }));

    await user.click(await screen.findByRole("button", { name: "Heart" }));
    await user.click(screen.getByRole("button", { name: "Save coin" }));

    expect(
      await screen.findByText(/An Oinkcast admin will take a quick look at your coin first/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to your room" })).toHaveAttribute("href", "/rooms/7");
  });

  it("lets the owner skip the coin and keep the default one", async () => {
    fakeApi(createRoomAnswers());
    const { user } = renderApp("/rooms/new");
    await user.type(await screen.findByLabelText("Room name"), "Movie night");
    await user.click(screen.getByRole("button", { name: "Next: design the coin" }));

    const skipLink = await screen.findByRole("link", { name: "Skip, use the default coin" });

    expect(skipLink).toHaveAttribute("href", "/rooms/7");
    expect(screen.getByRole("button", { name: "Save coin" })).toBeDisabled();
  });
});

describe("Create room on the home page", () => {
  it("is turned off once I own the most rooms allowed", async () => {
    // The rooms I own can be on any page, so the server counts them.
    const pageWithoutOwnedRooms = samplePage([sampleRoomCard({ my_role: "member" })], { count: 12 });
    fakeApi({
      "GET /api/me": { status: 200, body: sampleMe() },
      "GET /api/rooms/mine": { status: 200, body: { ...pageWithoutOwnedRooms, owned_room_count: 3 } },
    });

    renderApp("/");

    await waitFor(() => expect(screen.getByRole("button", { name: "Create room" })).toBeDisabled());
  });
});

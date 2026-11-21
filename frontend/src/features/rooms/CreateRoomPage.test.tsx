import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { MyCoinDesign } from "../../api/rooms";
import { fakeApi, type FakeAnswers } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import { sampleMe, samplePage, sampleRoomCard, sampleRoomDetail } from "../../test/sampleData";

const MINT = "#D0E8C5";
const INK = "#2E2440";
const COIN_SIZE = 6;
const PIXEL_COUNT = COIN_SIZE * COIN_SIZE;

// A heart-ish template: only the first row is Ink.
const TEMPLATE_PIXELS: (string | null)[] = Array.from({ length: PIXEL_COUNT }, (_unused, index) =>
  index < COIN_SIZE ? INK : null,
);

function savedDesign(status: MyCoinDesign["status"]): MyCoinDesign {
  return {
    id: 1,
    size: COIN_SIZE,
    pixels: TEMPLATE_PIXELS,
    status,
    ai_flag_reason: null,
    updated_at: "2026-11-20T12:00:00Z",
  };
}

/** A player making room 7 ("Movie night"), with the designer's palette and one template. */
function createRoomAnswers(extraAnswers: FakeAnswers = {}): FakeAnswers {
  return {
    "GET /api/me": { status: 200, body: sampleMe() },
    "POST /api/rooms": { status: 200, body: sampleRoomDetail({ my_role: "owner" }) },
    "GET /api/coins/palette": {
      status: 200,
      body: {
        id: "default",
        size: COIN_SIZE,
        colors: [
          { name: "Mint", hex: MINT },
          { name: "Ink", hex: INK },
        ],
        allows_transparent: true,
      },
    },
    "GET /api/coins/templates": {
      status: 200,
      body: [{ id: 1, name: "Heart", size: COIN_SIZE, pixels: TEMPLATE_PIXELS }],
    },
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
      createRoomAnswers({ "PUT /api/rooms/7/coin": { status: 200, body: savedDesign("approved") } }),
    );
    const { user, router } = renderApp("/rooms/new");
    await user.type(await screen.findByLabelText("Room name"), "Movie night");
    await user.click(screen.getByRole("button", { name: "Next: design the coin" }));

    await user.click(await screen.findByRole("button", { name: "Heart" }));
    await user.click(screen.getByRole("button", { name: "Mint" }));
    await user.click(screen.getByRole("button", { name: "Row 6, column 6: see-through" }));
    await user.click(screen.getByRole("button", { name: "Save coin" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/rooms/7"));
    const coinSave = sentRequests.find((request) => request.method === "PUT");
    const expectedPixels = [...TEMPLATE_PIXELS];
    expectedPixels[PIXEL_COUNT - 1] = MINT;
    expect(coinSave?.body).toEqual({ size: COIN_SIZE, pixels: expectedPixels });
  });

  it("says when a coin waits for an admin, and links to the room", async () => {
    fakeApi(
      createRoomAnswers({ "PUT /api/rooms/7/coin": { status: 200, body: savedDesign("pending_review") } }),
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

describe("CoinDesigner tools", () => {
  async function openDesigner() {
    fakeApi(createRoomAnswers());
    const rendered = renderApp("/rooms/new");
    await rendered.user.type(await screen.findByLabelText("Room name"), "Movie night");
    await rendered.user.click(screen.getByRole("button", { name: "Next: design the coin" }));
    await screen.findByRole("heading", { name: "Design your coin" });
    return rendered;
  }

  it("fills the empty area, then undo brings the blank coin back", async () => {
    const { user } = await openDesigner();
    const pixelGrid = screen.getByRole("group", { name: "Coin pixels" });

    await user.click(screen.getByRole("button", { name: "Fill" }));
    await user.click(within(pixelGrid).getByRole("button", { name: "Row 3, column 3: see-through" }));

    expect(within(pixelGrid).queryAllByRole("button", { name: /see-through/ })).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(within(pixelGrid).getAllByRole("button", { name: /see-through/ })).toHaveLength(PIXEL_COUNT);
  });

  it("erases a pixel, and works with the keyboard", async () => {
    const { user } = await openDesigner();
    const pixelGrid = screen.getByRole("group", { name: "Coin pixels" });
    within(pixelGrid).getByRole("button", { name: "Row 1, column 1: see-through" }).focus();

    await user.keyboard("{Enter}");
    expect(within(pixelGrid).getByRole("button", { name: "Row 1, column 1: Mint" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Erase" }));
    await user.click(within(pixelGrid).getByRole("button", { name: "Row 1, column 1: Mint" }));

    expect(
      within(pixelGrid).getByRole("button", { name: "Row 1, column 1: see-through" }),
    ).toBeInTheDocument();
  });
});

describe("Create room on the home page", () => {
  it("is turned off once I own the most rooms allowed", async () => {
    const ownedRooms = [1, 2, 3].map((roomId) => sampleRoomCard({ id: roomId, my_role: "owner" }));
    fakeApi({
      "GET /api/me": { status: 200, body: sampleMe() },
      "GET /api/rooms/mine": { status: 200, body: samplePage(ownedRooms) },
    });

    renderApp("/");

    await waitFor(() => expect(screen.getByRole("button", { name: "Create room" })).toBeDisabled());
  });
});

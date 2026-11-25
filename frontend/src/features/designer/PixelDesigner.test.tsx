import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DrawingKit } from "../../api/designs";
import type { Me } from "../../api/me";
import { fakeApi } from "../../test/fakeApi";
import { renderApp } from "../../test/renderApp";
import {
  SAMPLE_INK,
  SAMPLE_MINT,
  sampleDesign,
  sampleDrawingKit,
  sampleMe,
  sampleOwnDesign,
  samplePage,
} from "../../test/sampleData";

const FREE_PIXEL_COUNT = 64;

// What the store may sell one day: a 10x10 frame and another palette.
const NEON_GREEN = "#39FF14";
const BIGGER_KIT = sampleDrawingKit({
  sizes: [8, 10],
  palettes: [
    ...sampleDrawingKit().palettes,
    { id: "neon", name: "Neon", colors: [{ name: "Neon green", hex: NEON_GREEN }] },
  ],
});

/** Open the designer for my frame on the profile page. */
async function openDesigner(kit: DrawingKit = sampleDrawingKit(), me: Partial<Me> = {}) {
  const sentRequests = fakeApi({
    "GET /api/me": { status: 200, body: sampleMe(me) },
    "GET /api/piggybank/history": { status: 200, body: samplePage([]) },
    "GET /api/me/drawing-kit": { status: 200, body: kit },
    "PUT /api/me/frame": { status: 200, body: sampleOwnDesign() },
  });
  const rendered = renderApp("/profile");
  await rendered.user.click(await screen.findByRole("button", { name: /(Design a|Edit) frame/ }));
  const board = await screen.findByRole("group", { name: "Frame pixels" });
  return { ...rendered, board, sentRequests };
}

function seeThroughPixels(board: HTMLElement): HTMLElement[] {
  return within(board).queryAllByRole("button", { name: /see-through/ });
}

describe("PixelDesigner tools", () => {
  it("starts with an empty 8x8 board", async () => {
    const { board } = await openDesigner();

    expect(seeThroughPixels(board)).toHaveLength(FREE_PIXEL_COUNT);
    expect(screen.getByRole("button", { name: "Save frame" })).toBeDisabled();
  });

  it("fills the empty area, then undo brings the blank board back", async () => {
    const { user, board } = await openDesigner();

    await user.click(screen.getByRole("button", { name: "Fill" }));
    await user.click(within(board).getByRole("button", { name: "Row 3, column 3: see-through" }));

    expect(seeThroughPixels(board)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(seeThroughPixels(board)).toHaveLength(FREE_PIXEL_COUNT);
  });

  it("has nothing to undo after pressing a pixel that already has the color", async () => {
    const { user, board } = await openDesigner();

    await user.click(screen.getByRole("button", { name: "Erase" }));
    await user.click(within(board).getByRole("button", { name: "Row 2, column 2: see-through" }));

    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  it("draws only with the main mouse button", async () => {
    const { user, board } = await openDesigner();
    const pixel = within(board).getByRole("button", { name: "Row 1, column 1: see-through" });

    await user.pointer({ keys: "[MouseRight]", target: pixel });

    expect(seeThroughPixels(board)).toHaveLength(FREE_PIXEL_COUNT);
  });

  it("erases a pixel", async () => {
    const { user, board } = await openDesigner();
    await user.click(within(board).getByRole("button", { name: "Row 1, column 1: see-through" }));

    await user.click(screen.getByRole("button", { name: "Erase" }));
    await user.click(within(board).getByRole("button", { name: "Row 1, column 1: Mint" }));

    expect(seeThroughPixels(board)).toHaveLength(FREE_PIXEL_COUNT);
  });

  it("sends the drawing with its size", async () => {
    const { user, board, sentRequests } = await openDesigner();

    await user.click(screen.getByRole("button", { name: "Heart" }));
    await user.click(screen.getByRole("button", { name: "Mint" }));
    await user.click(within(board).getByRole("button", { name: "Row 8, column 8: see-through" }));
    await user.click(screen.getByRole("button", { name: "Save frame" }));

    await waitFor(() => expect(sentRequests.some((request) => request.method === "PUT")).toBe(true));
    const save = sentRequests.find((request) => request.method === "PUT");
    const expectedPixels = [...(sampleDrawingKit().templates[0]?.pixels ?? [])];
    expectedPixels[FREE_PIXEL_COUNT - 1] = SAMPLE_MINT;
    expect(save?.path).toBe("/api/me/frame");
    expect(save?.body).toEqual({ size: 8, pixels: expectedPixels });
  });
});

describe("PixelDesigner with the keyboard", () => {
  it("moves with the arrow keys and draws with Enter", async () => {
    const { user, board } = await openDesigner();
    within(board).getByRole("button", { name: "Row 1, column 1: see-through" }).focus();

    await user.keyboard("{ArrowRight}{ArrowDown}{Enter}");

    expect(within(board).getByRole("button", { name: "Row 2, column 2: Mint" })).toHaveFocus();
    expect(seeThroughPixels(board)).toHaveLength(FREE_PIXEL_COUNT - 1);
  });

  it("takes one Tab to get past the board, however many pixels it has", async () => {
    const { board } = await openDesigner();

    const tabStops = within(board)
      .getAllByRole("button")
      .filter((pixel) => pixel.tabIndex === 0);

    expect(tabStops).toHaveLength(1);
  });
});

describe("PixelDesigner with the free kit", () => {
  it("has no size choice and just one list of colors", async () => {
    await openDesigner();

    expect(screen.queryByRole("group", { name: "Frame size" })).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Colors" })).toBeInTheDocument();
  });

  it("hides templates that are bigger than the board", async () => {
    const bigTemplate = { ...sampleDesign(SAMPLE_INK, 10), id: 2, name: "Castle" };
    const kit = sampleDrawingKit({ templates: [...sampleDrawingKit().templates, bigTemplate] });

    await openDesigner(kit);

    expect(screen.getByRole("button", { name: "Heart" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Castle" })).not.toBeInTheDocument();
  });

  it("opens a 6x6 drawing from before 8x8 frames in the middle of the board", async () => {
    const oldFrame = sampleOwnDesign({ ...sampleDesign(SAMPLE_INK, 6) });

    const { board } = await openDesigner(sampleDrawingKit(), { my_frame_design: oldFrame });

    expect(within(board).getAllByRole("button", { name: /: Ink/ })).toHaveLength(36);
    expect(within(board).getByRole("button", { name: "Row 1, column 1: see-through" })).toBeInTheDocument();
    expect(within(board).getByRole("button", { name: "Row 2, column 2: Ink" })).toBeInTheDocument();
  });
});

describe("PixelDesigner with more sizes and palettes", () => {
  it("draws on a bigger board with colors from another palette", async () => {
    const { user, board, sentRequests } = await openDesigner(BIGGER_KIT);

    await user.click(screen.getByRole("radio", { name: "10x10" }));
    const neonColors = screen.getByRole("group", { name: "Neon colors" });
    await user.click(within(neonColors).getByRole("button", { name: "Neon green" }));
    await user.click(within(board).getByRole("button", { name: "Row 10, column 10: see-through" }));
    await user.click(screen.getByRole("button", { name: "Save frame" }));

    await waitFor(() => expect(sentRequests.some((request) => request.method === "PUT")).toBe(true));
    const save = sentRequests.find((request) => request.method === "PUT");
    const expectedPixels: (string | null)[] = Array.from({ length: 100 }, () => null);
    expectedPixels[99] = NEON_GREEN;
    expect(save?.body).toEqual({ size: 10, pixels: expectedPixels });
  });

  it("keeps the drawing in the middle when the size changes, and undo brings it back", async () => {
    const { user, board } = await openDesigner(BIGGER_KIT);
    await user.click(within(board).getByRole("button", { name: "Row 1, column 1: see-through" }));

    await user.click(screen.getByRole("radio", { name: "10x10" }));

    expect(within(board).getByRole("button", { name: "Row 2, column 2: Mint" })).toBeInTheDocument();
    expect(within(board).getAllByRole("button")).toHaveLength(100);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(within(board).getByRole("button", { name: "Row 1, column 1: Mint" })).toBeInTheDocument();
    expect(within(board).getAllByRole("button")).toHaveLength(FREE_PIXEL_COUNT);
  });

  it("opens a 10x10 drawing at its own size", async () => {
    const bigFrame = sampleOwnDesign({ ...sampleDesign(SAMPLE_INK, 10) });

    const { board } = await openDesigner(BIGGER_KIT, { my_frame_design: bigFrame });

    expect(within(board).getAllByRole("button", { name: /: Ink/ })).toHaveLength(100);
    expect(screen.getByRole("radio", { name: "10x10" })).toBeChecked();
  });
});

import { describe, expect, it } from "vitest";

import { pigColors } from "../pigs/pigPixels";
import {
  columnsToFrontFeet,
  columnsToSnoutTip,
  drawPig,
  PIG_CANVAS_HEIGHT,
  PIG_CANVAS_WIDTH,
  sinkWhenTipped,
  type PigPose,
} from "./drawPig";
import { ORDINARY_PIG_LOOKS, PIG_LOOK_OPTIONS, type PigLooks } from "./pigTraits";

const SEE_THROUGH = ".";

/** Every look with one gene changed to each of its options, so each option gets drawn once. */
function everySingleChange(): PigLooks[] {
  const allLooks: PigLooks[] = [];
  for (const [geneName, options] of Object.entries(PIG_LOOK_OPTIONS)) {
    for (const option of options) {
      allLooks.push({ ...ORDINARY_PIG_LOOKS, [geneName]: option });
    }
  }
  return allLooks;
}

/** The rightmost column with a drawn pixel, in any row. */
function rightmostDrawnColumn(rows: string[]): number {
  let rightmost = -1;
  for (const row of rows) {
    for (let column = 0; column < row.length; column += 1) {
      if (row.charAt(column) !== SEE_THROUGH) {
        rightmost = Math.max(rightmost, column);
      }
    }
  }
  return rightmost;
}

describe("drawPig", () => {
  it("draws every pig on the same canvas size", () => {
    for (const looks of everySingleChange()) {
      const rows = drawPig(looks);

      expect(rows).toHaveLength(PIG_CANVAS_HEIGHT);
      for (const row of rows) {
        expect(row).toHaveLength(PIG_CANVAS_WIDTH);
      }
    }
  });

  it("draws the same pig the same way every time", () => {
    const looks: PigLooks = { ...ORDINARY_PIG_LOOKS, ears: "giant_floppy", pattern: "spots" };

    expect(drawPig(looks)).toEqual(drawPig(looks));
  });

  it("puts the feet on the bottom row", () => {
    for (const looks of everySingleChange()) {
      const bottomRow = drawPig(looks).at(-1) ?? "";

      expect(bottomRow.replaceAll(SEE_THROUGH, "")).not.toBe("");
    }
  });

  it("draws taller legs higher off the ground", () => {
    const stubby = drawPig({ ...ORDINARY_PIG_LOOKS, leg_length: "stubby" });
    const tall = drawPig({ ...ORDINARY_PIG_LOOKS, leg_length: "tall" });

    expect(tall).not.toEqual(stubby);
    const firstDrawnRow = (rows: string[]) => rows.findIndex((row) => row.replaceAll(SEE_THROUGH, "") !== "");
    expect(firstDrawnRow(tall)).toBeLessThan(firstDrawnRow(stubby));
  });

  it("knows where the tip of the snout is, so snouts line up at the finish", () => {
    for (const looks of everySingleChange()) {
      const rows = drawPig(looks);

      expect(rightmostDrawnColumn(rows)).toBe(columnsToSnoutTip(looks) - 1);
    }
  });

  it("keeps the snout tip in the same place when the pig stops, sniffs or lies down", () => {
    const stillPoses: PigPose[] = ["standing", "sniffing", "lying", "sleeping"];
    for (const pose of stillPoses) {
      for (const looks of everySingleChange()) {
        expect(rightmostDrawnColumn(drawPig(looks, pose))).toBe(columnsToSnoutTip(looks) - 1);
      }
    }
  });

  it("knows where the front feet touch the ground, so a pig that trips tips over them", () => {
    for (const looks of everySingleChange()) {
      const feetRow = drawPig(looks).at(-1) ?? "";

      expect(rightmostDrawnColumn([feetRow])).toBe(columnsToFrontFeet(looks) - 1);
    }
  });

  it("lifts a tipped pig with a big, low head more, so its snout stays out of the ground", () => {
    const bigLowHead: PigLooks = {
      ...ORDINARY_PIG_LOOKS,
      head_size: "giant",
      snout: "huge",
      leg_length: "stubby",
    };
    const smallHighHead: PigLooks = {
      ...ORDINARY_PIG_LOOKS,
      head_size: "small",
      snout: "button",
      leg_length: "tall",
    };

    expect(sinkWhenTipped(bigLowHead, 0)).toBe(0);
    expect(sinkWhenTipped(bigLowHead, 30)).toBeGreaterThan(sinkWhenTipped(smallHighHead, 30));
  });

  it("only moves the head down to sniff", () => {
    const standing = drawPig(ORDINARY_PIG_LOOKS, "standing");
    const sniffing = drawPig(ORDINARY_PIG_LOOKS, "sniffing");

    expect(sniffing).not.toEqual(standing);
    // Everything behind the head and its floppy ears (the tail, the back of the body, the back
    // leg) stays put.
    const behindTheHead = (rows: string[]) => rows.map((row) => row.slice(0, 8));
    expect(behindTheHead(sniffing)).toEqual(behindTheHead(standing));
  });

  it("lies down on the ground to sleep, with no legs showing", () => {
    const standing = drawPig(ORDINARY_PIG_LOOKS, "standing");
    const lying = drawPig(ORDINARY_PIG_LOOKS, "lying");

    const firstDrawnRow = (rows: string[]) => rows.findIndex((row) => row.replaceAll(SEE_THROUGH, "") !== "");
    expect(firstDrawnRow(lying)).toBeGreaterThan(firstDrawnRow(standing));
    // The bottom row is the belly's outline, from the back of the body, not two feet.
    const bottomRow = lying.at(-1) ?? "";
    expect(bottomRow.slice(4, 12)).toBe("oooooooo");
  });

  it("only shuts the eyes when a lying pig falls asleep", () => {
    const lying = drawPig(ORDINARY_PIG_LOOKS, "lying");
    const sleeping = drawPig(ORDINARY_PIG_LOOKS, "sleeping");

    let changedPixels = 0;
    lying.forEach((row, rowIndex) => {
      for (let column = 0; column < row.length; column += 1) {
        if (row.charAt(column) !== sleeping[rowIndex]?.charAt(column)) {
          changedPixels += 1;
        }
      }
    });
    expect(changedPixels).toBeGreaterThan(0);
    expect(changedPixels).toBeLessThanOrEqual(4);
  });

  it("only moves the legs in a running step", () => {
    const standing = drawPig(ORDINARY_PIG_LOOKS, "standing");
    const reaching = drawPig(ORDINARY_PIG_LOOKS, "reaching");

    expect(reaching).not.toEqual(standing);
    const bodyRows = (rows: string[]) => rows.slice(0, 15);
    expect(bodyRows(reaching)).toEqual(bodyRows(standing));
  });

  it("colors the coat and pattern by the pig's genes", () => {
    const colors = pigColors({ ...ORDINARY_PIG_LOOKS, coat: "lavender", pattern_color: "mint" });

    expect(Object.values(colors)).toContain("fill-lavender");
    expect(Object.values(colors)).toContain("fill-mint");
  });
});

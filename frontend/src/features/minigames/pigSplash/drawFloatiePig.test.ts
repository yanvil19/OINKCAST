import { describe, expect, it } from "vitest";

import {
  drawFloatiePig,
  FLOATIE_PIG_CANVAS_HEIGHT,
  FLOATIE_PIG_CANVAS_WIDTH,
  floatiePigBodyRows,
  floatiePigColors,
  type FloatieAir,
  type FloatiePigPose,
} from "./drawFloatiePig";
import {
  FLOATIE_PIG_LOOK_OPTIONS,
  ORDINARY_FLOATIE_PIG_LOOKS,
  type FloatiePigLooks,
} from "./floatiePigTraits";

const SEE_THROUGH = ".";
const FLOATIE = "f";
const SHINE = "w";
const ALL_POSES: FloatiePigPose[] = [
  "resting",
  "falling",
  "kicking_out",
  "kicking_in",
  "sipping",
  "cheering",
];

const BIGGEST_PIG: FloatiePigLooks = {
  ...ORDINARY_FLOATIE_PIG_LOOKS,
  belly: "very_chubby",
  head_size: "giant",
  leg_length: "tall",
  floatie_size: "big",
  floatie_style: "duck",
  snout: "huge",
};
const SMALLEST_PIG: FloatiePigLooks = {
  ...ORDINARY_FLOATIE_PIG_LOOKS,
  belly: "slim",
  head_size: "small",
  leg_length: "stubby",
  floatie_size: "tiny",
  ears: "tiny",
  snout: "button",
};

/** Every look with one gene changed to each of its options, and the two extremes. */
function everyKindOfPig(): FloatiePigLooks[] {
  const allLooks: FloatiePigLooks[] = [BIGGEST_PIG, SMALLEST_PIG];
  for (const [geneName, options] of Object.entries(FLOATIE_PIG_LOOK_OPTIONS)) {
    for (const option of options) {
      allLooks.push({ ...ORDINARY_FLOATIE_PIG_LOOKS, [geneName]: option });
    }
  }
  return allLooks;
}

function countPixels(rows: string[], character: string): number {
  return rows.join("").split(character).length - 1;
}

describe("drawFloatiePig", () => {
  it("draws every pig in every pose on the same canvas size", () => {
    for (const looks of everyKindOfPig()) {
      for (const pose of ALL_POSES) {
        const rows = drawFloatiePig(looks, pose);

        expect(rows).toHaveLength(FLOATIE_PIG_CANVAS_HEIGHT);
        for (const row of rows) {
          expect(row).toHaveLength(FLOATIE_PIG_CANVAS_WIDTH);
        }
      }
    }
  });

  it("has a color for every pixel it draws", () => {
    for (const looks of everyKindOfPig()) {
      const colors = floatiePigColors(looks);
      for (const pose of ALL_POSES) {
        const usedCharacters = new Set(drawFloatiePig(looks, pose).join(""));
        usedCharacters.delete(SEE_THROUGH);

        for (const character of usedCharacters) {
          expect(colors).toHaveProperty(character);
        }
      }
    }
  });

  it("puts every pig's feet on the bottom row", () => {
    for (const looks of everyKindOfPig()) {
      const bottomRow = drawFloatiePig(looks).at(-1) ?? "";

      expect(bottomRow.replaceAll(SEE_THROUGH, "")).not.toBe("");
    }
  });

  it("keeps the biggest pig's pointy ears inside the canvas", () => {
    const topRow = drawFloatiePig(BIGGEST_PIG)[0] ?? "";

    // The very top row only has the two ears' tips.
    expect(topRow.replaceAll(SEE_THROUGH, "")).toBe("oooo");
  });

  it("is the same on both sides, so it looks straight at the player", () => {
    for (const row of drawFloatiePig(ORDINARY_FLOATIE_PIG_LOOKS)) {
      const mirroredRow = [...row].reverse().join("");

      expect(row).toBe(mirroredRow);
    }
  });

  it("gives every pig a floatie, whatever its style", () => {
    for (const floatieStyle of FLOATIE_PIG_LOOK_OPTIONS.floatie_style) {
      const rows = drawFloatiePig({ ...ORDINARY_FLOATIE_PIG_LOOKS, floatie_style: floatieStyle });

      expect(countPixels(rows, FLOATIE)).toBeGreaterThan(0);
    }
  });

  it("draws a smaller floatie as it loses air", () => {
    const duckPig: FloatiePigLooks = { ...ORDINARY_FLOATIE_PIG_LOOKS, floatie_style: "duck" };
    const floatiePixels = (air: FloatieAir) => countPixels(drawFloatiePig(duckPig, "resting", air), FLOATIE);

    expect(floatiePixels("soft")).toBeLessThan(floatiePixels("full"));
    expect(floatiePixels("flat")).toBeLessThan(floatiePixels("soft"));
  });

  it("never covers the eyes with a wide snout on a small head", () => {
    const looks: FloatiePigLooks = {
      ...ORDINARY_FLOATIE_PIG_LOOKS,
      head_size: "small",
      snout: "huge",
      eyes: "sparkly",
      // A floatie without white on it, so the only white is the eyes' sparkle.
      floatie_style: "duck",
    };

    expect(countPixels(drawFloatiePig(looks), SHINE)).toBe(2);
  });

  it("only moves the legs to kick", () => {
    const resting = drawFloatiePig(ORDINARY_FLOATIE_PIG_LOOKS, "resting");
    const kicking = drawFloatiePig(ORDINARY_FLOATIE_PIG_LOOKS, "kicking_out");

    expect(kicking).not.toEqual(resting);
    const aboveTheLegs = (rows: string[]) => rows.slice(0, FLOATIE_PIG_CANVAS_HEIGHT - 3);
    expect(aboveTheLegs(kicking)).toEqual(aboveTheLegs(resting));
  });

  it("puts more rows of a pig with tall legs under water", () => {
    const stubby = floatiePigBodyRows({ ...ORDINARY_FLOATIE_PIG_LOOKS, leg_length: "stubby" });
    const tall = floatiePigBodyRows({ ...ORDINARY_FLOATIE_PIG_LOOKS, leg_length: "tall" });

    expect(tall).toBeGreaterThan(stubby);
  });

  it("colors the coat and the floatie by the pig's genes", () => {
    const looks: FloatiePigLooks = { ...ORDINARY_FLOATIE_PIG_LOOKS, coat: "lavender", floatie_color: "mint" };

    const colors = floatiePigColors(looks);

    expect(Object.values(colors)).toContain("fill-lavender");
    expect(colors[FLOATIE]).toBe("fill-mint");
  });
});
